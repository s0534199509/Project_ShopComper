import jwt from 'jsonwebtoken';//ייבוא של jwt
export const createToken = ({_id,role})=>{//פונקציה שיוצרת טוקן לפי נתוני הראשה
const payload = {userId:_id,role:role};//הפיילוד הוא אובייקט שמכיל את האיידי של המשתמש ואת התפקיד שלו   
const JWT_SECRET = process.env.JWT_SECRET;//הסוד של הטוקן
const token = jwt.sign(payload,JWT_SECRET);
    
}