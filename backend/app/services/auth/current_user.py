from fastapi import Depends
from app.services.auth.dependencies import get_current_user


def get_current_user_id(user=Depends(get_current_user)):
    return user.id
