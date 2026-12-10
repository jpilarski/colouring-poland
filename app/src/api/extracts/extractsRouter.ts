import express from 'express';

import extractController from './extractController';

const router = express.Router();

router.get('/', extractController.getAllDataExtracts);
router.get('/:extract_id/download', extractController.downloadDataExtract);
router.get('/:extract_id', extractController.getDataExtract);

export default router;
