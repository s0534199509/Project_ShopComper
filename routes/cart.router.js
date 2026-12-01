import express from 'express';
import { addToCartSchema, removeFromCartSchema } from '../validations/cart.validation.js';
import { validateBody } from '../middlewares/validatoloi.middleware.js';
import { 
  getCart, 
  addToCart, 
  removeFromCart 
} from '../controllers/cart.controller.js';
import { auth } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.get('/', auth, getCart);

router.post('/', auth, validateBody(addToCartSchema), addToCart);

router.delete('/item', auth, validateBody(removeFromCartSchema), removeFromCart);

export default router;