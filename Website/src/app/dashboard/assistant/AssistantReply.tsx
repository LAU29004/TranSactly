const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function dateLabel(value: string) {
  const day = new Date(value);
  return Number.isNaN(day.valueOf()) ? value : dateFormat.format(day);
}

// Group the original digits without rounding amounts or changing signs.
function currency(text: string) {
  return text.replace(/₹(-?)(\d+)(\.\d+)?/g, (_, sign, digits, fraction) =>
    "₹" + sign + digits.replace(/\B(?=(\d{2})*\d{3}$)/g, ",") + (fraction || "")
  );
}

export default function AssistantReply({ text, question = "" }: { text: string; question?: string }) {
  const demo = /^Demo data\s*·\s*/.exec(text);
  let body = text.slice(demo?.[0].length ?? 0);
  const period = /^(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})(?: *· *)?/.exec(body);
  if (period) body = body.slice(period[0].length).trimStart();
  const lines = currency(body).split(/\r?\n/);
  const rows = lines.map(line => /^(.+?):\s*(₹-?[\d,]+(?:\.\d+)?)[.]?$/.exec(line.trim()));
  const ranked = /\b(merchants?|vendors?|shops?|stores?)\b/i.test(question) && rows.every(Boolean);

  return (
    <div style={{overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums"}}>
      {(demo || period) && (
        <div style={{display:"flex", alignItems:"center", flexWrap:"wrap", gap:8, marginBottom:8, fontSize:12}}>
          {demo && <strong style={{background:"#fff1cf",color:"#745000",padding:"2px 7px",borderRadius:6}}>Demo data</strong>}
          {period && <span>{dateLabel(period[1])} – {dateLabel(period[2])}</span>}
        </div>
      )}
      {ranked && <strong style={{fontSize:15,color:"var(--ivory)"}}>Top merchants</strong>}
      {lines.map((line, i) => {
        const row = rows[i];
        if (!row) return <div key={i} style={{whiteSpace:"pre-wrap", marginTop:i ? 6 : 0}}>{line || <br />}</div>;
        return (
          <div key={i} style={{display:"flex",alignItems:"baseline",flexWrap:"wrap",gap:"2px 18px",
            justifyContent:"space-between",padding:"7px 0",minWidth:"min(19rem, 56vw)",
            borderTop:i ? "1px solid rgba(100,120,145,.18)" : undefined}}>
            <span>{ranked && <span style={{marginRight:10,color:"var(--amber)"}}>{i+1}.</span>}{row[1]}</span>
            <strong style={{marginLeft:"auto",color:"var(--ivory)"}}>{row[2]}</strong>
          </div>
        );
      })}
    </div>
  );
}
