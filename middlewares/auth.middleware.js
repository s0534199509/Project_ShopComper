import jwt from "jsonwebtoken";
import { AppError } from "../utils/appErrors.js";
import { env } from "../config/env.js";

// Authorization
// Authentication

// בדיקת הרשאות
// אם נכנסתי למערכת
export const auth = (req, res, next) => {
    try {
        const { authorization } = req.headers;
        const [, token] = authorization.split(' ');

        const JWT_SECRET = env.JWT_SECRET;
        const user = jwt.verify(token, JWT_SECRET);

        // הוספנו את האוביקט של ההרשאות - קוד משתמש ותפקיד לאוביקט הבקשה
        req.userData = user; // { userId, role }
        // מעביר למידלוואר הבא
        next();
    } catch (error) {
        throw new AppError('auth invalid', 401, 'auth');
    }
};

// האם יש הרשאת מנהל
export const authAdmin = (req, res, next) => {
    if (req.userData?.role !== 'admin') {
        // רשום למערכת עם הרשאה אחרת
        throw new AppError('auth invalid', 403, 'auth');
    }
    next();
};

// middleware creator - מקבל תפקיד (או רשימת תפקידים) ומחזיר מידלוואר מתאים
export const authRole = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.userData?.role)) {
            throw new AppError('auth invalid', 403, 'auth');
        }
        next();
    };
};