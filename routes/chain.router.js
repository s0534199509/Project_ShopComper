import { Router } from 'express';
import {
  getAllChains,
  getChainById,
  createChain,
  updateChain,
  patchChain,
  deleteChain,
} from '../controllers/chain.controller.js';
import { validateBody } from '../middlewares/validatoloi.middleware.js';

import { chainPostSchema, chainPatchSchema } from '../validations/Chain.validation.js';
import { auth,authAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', getAllChains);

router.get('/:id', getChainById);

router.post('/', auth, authAdmin, validateBody(chainPostSchema), createChain);

router.put('/:id', auth, authAdmin, validateBody(chainPostSchema), updateChain);

router.patch('/:id', auth, authAdmin, validateBody(chainPatchSchema), patchChain);

router.delete('/:id', auth, authAdmin, deleteChain);

export default router;