import { Router } from 'express';
import conversationRoutes from './conversationRoutes';
import cropRoutes from './cropRoutes';
import farmerRoutes from './farmerRoutes';
import healthRoutes from './healthRoutes';
import marketRoutes from './marketRoutes';
import prosperityRoutes from './prosperityRoutes';
import schemeRoutes from './schemeRoutes';
import voiceKrishiRoutes from './voiceKrishiRoutes';
import waterRoutes from './waterRoutes';
import weatherRoutes from './weatherRoutes';

const apiRouter = Router();

apiRouter.use(healthRoutes);
apiRouter.use(farmerRoutes);
apiRouter.use(conversationRoutes);
apiRouter.use(voiceKrishiRoutes);
apiRouter.use(weatherRoutes);
apiRouter.use(waterRoutes);
apiRouter.use(cropRoutes);
apiRouter.use(marketRoutes);
apiRouter.use(schemeRoutes);
apiRouter.use(prosperityRoutes);

export default apiRouter;
