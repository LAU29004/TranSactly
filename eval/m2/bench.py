"""New process per model. Synthetic only. Outputs aggregate numbers and fixture IDs."""
import os
import re
from time import perf_counter as clock
import psutil
import numpy as np
from fixtures import corpus, QUERIES, OWNERS
from encoder import instance


def memory():
    m = psutil.Process().memory_info()
    return round(m.rss / 2**20, 2), round(getattr(m, "peak_wset", 0) / 2**20, 2)


def rank(matrix, vector, k):
    if type(k) is not int or not 1 <= k <= 10:
        raise ValueError("Invalid K")
    return np.argsort(-(matrix @ vector), kind="stable")[:k] + 1


def main():
    docs = [corpus()[i-1] for i in OWNERS[1]]
    key = os.environ["M2_MODEL"]
    print(key, "base", memory())
    if key == "lex":
        vocab = sorted(set(re.findall("[a-z]+", " ".join(docs).lower())))
        def embed(s):
            terms = set(re.findall("[a-z]+", s.lower()))
            v = np.array([t in terms for t in vocab], dtype=np.float32)
            return v / max(1, np.linalg.norm(v))
        matrix = np.stack(list(map(embed, docs)))
    else:
        model = instance()
        t = clock()
        model.load()
        print("init", round((clock()-t)*1000, 2), memory())
        for b in (1, 4, 8):
            t = clock()
            matrix = np.vstack([model.batch(docs[j:j+b]) for j in range(0, len(docs), b)])
            print("docs/s", b, round(len(docs)/(clock()-t), 2), memory())
        def embed(s):
            return model.embed(s, query=True)
    times, scores, top = [], [], []
    for rep in range(3):
        for q, expected in QUERIES:
            t = clock()
            v = embed(q)
            mid = clock()
            ids = rank(matrix, v, 10)
            end = clock()
            times.append([(mid-t)*1000, (end-mid)*1000, (end-t)*1000])
            if rep:
                continue
            top.append(int(ids[0]))
            hits = [int(i in expected) for i in ids]
            metrics = [1/(hits.index(1)+1) if any(hits) else 0]
            for k in (3, 5, 10):
                weights = 1/np.log2(np.arange(2, k+2))
                count = sum(hits[:k])
                metrics.extend([count/k, count/len(expected),
                                np.dot(hits[:k], weights)/sum(weights[:len(expected)])])
            scores.append(metrics)
    print("MRR10 PRN", np.round(np.mean(scores, axis=0), 4).tolist())
    print("med/p95", np.round(np.percentile(times, [50,95],axis=0), 4).tolist())
    print("top", top, "end", memory())


if __name__ == "__main__":
    main()
