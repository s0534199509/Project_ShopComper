import { Router } from 'express';
import {
  getAllPrices,
  getPriceById,
  createPrice,
  updatePrice,
  patchPrice,
  deletePrice,
} from '../controllers/price.controller.js';
import { validateBody } from '../middlewares/validatoloi.middleware.js';
import { pricePostSchema, pricePatchSchema } from '../validations/price.validation.js' ;
import { auth,authAdmin } from '../middlewares/auth.middleware.js';


const router = Router();

router.get('/', getAllPrices);

router.get('/:id', getPriceById);

router.post('/', auth, authAdmin, validateBody(pricePostSchema), createPrice);

router.put('/:id', auth, authAdmin, validateBody(pricePostSchema), updatePrice);

router.patch('/:id', auth, authAdmin, validateBody(pricePatchSchema), patchPrice);

router.delete('/:id', auth, authAdmin, deletePrice);

export default router;