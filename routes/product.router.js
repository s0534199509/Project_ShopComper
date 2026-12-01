import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductById,
  patchProduct,
  updateProduct,
} from '../controllers/product.controller.js';
import { validateBody } from '../middlewares/validatoloi.middleware.js';
import { createProductSchema, productUpdateSchema } from '../validations/product.validation.js';
import { auth,authAdmin } from '../middlewares/auth.middleware.js';


const router = Router();


router.get('/', getAllProducts);
router.get('/:id', getProductById);
router.post('/', auth, authAdmin, validateBody(createProductSchema),  createProduct);
router.put('/:id', auth, authAdmin, validateBody(createProductSchema), updateProduct);
router.patch('/:id', auth, authAdmin, validateBody(productUpdateSchema), patchProduct);
router.delete('/:id', auth, authAdmin, deleteProduct);


export default router;