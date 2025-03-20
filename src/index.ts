import express from 'express';
import { logger } from './utils/logger';
import { OrchestratorService } from './services/orchestrator-service';
import { CostOptimizer } from './services/cost-optimizer';
import { ScalingPredictor } from './services/scaling-predictor';
import { CloudProviderRegistry } from './providers/provider-registry';
import * as cron from 'node-cron';

class OrchestratorApp {
	private app: express.Application;
	private orchestrator: OrchestratorService;
	private costOptimizer: CostOptimizer;
	private scalingPredictor: ScalingPredictor;
	private port: number;

	constructor() {
		this.app = express();
		this.port = parseInt(process.env.PORT || '3000', 10);
		
		// Initialize services
		const providerRegistry = new CloudProviderRegistry();
		this.orchestrator = new OrchestratorService(providerRegistry);
		this.costOptimizer = new CostOptimizer(providerRegistry);
		this.scalingPredictor = new ScalingPredictor();
		
		this.setupMiddleware();
		this.setupRoutes();
		this.setupScheduledJobs();
	}

	private setupMiddleware(): void {
		this.app.use(express.json());
		this.app.use(express.urlencoded({ extended: true }));
	}

	private setupRoutes(): void {
		// Health check endpoint
		this.app.get('/health', (req, res) => {
			res.json({ status: 'healthy', timestamp: new Date().toISOString() });
		});

		// Deployment endpoints
		this.app.post('/deploy', async (req, res) => {
			try {
				const result = await this.orchestrator.deploy(req.body);
				res.json({ success: true, deployment: result });
			} catch (error) {
				logger.error('Deployment failed:', error);
				res.status(500).json({ success: false, error: (error as Error).message });
			}
		});

		// Status endpoint
		this.app.get('/status', async (req, res) => {
			try {
				const status = await this.orchestrator.getStatus();
				res.json(status);
			} catch (error) {
				logger.error('Failed to get status:', error);
				res.status(500).json({ error: (error as Error).message });
			}
		});

		// Cost optimization endpoint
		this.app.post('/optimize', async (req, res) => {
			try {
				const recommendations = await this.costOptimizer.analyze();
				res.json({ recommendations });
			} catch (error) {
				logger.error('Cost optimization failed:', error);
				res.status(500).json({ error: (error as Error).message });
			}
		});
	}

	private setupScheduledJobs(): void {
		// Run cost optimization every hour
		cron.schedule('0 * * * *', async () => {
			logger.info('Running scheduled cost optimization...');
			try {
				await this.costOptimizer.optimize();
			} catch (error) {
				logger.error('Scheduled cost optimization failed:', error);
			}
		});

		// Update scaling predictions every 15 minutes
		cron.schedule('*/15 * * * *', async () => {
			logger.info('Updating scaling predictions...');
			try {
				await this.scalingPredictor.updatePredictions();
			} catch (error) {
				logger.error('Scaling prediction update failed:', error);
			}
		});
	}

	public start(): void {
		this.app.listen(this.port, () => {
			logger.info(`Orchestrator service started on port ${this.port}`);
		});
	}
}

// Start the application
if (require.main === module) {
	const app = new OrchestratorApp();
	app.start();
}

export { OrchestratorApp };