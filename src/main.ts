import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { httpLogger } from './common/http-logger.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: ['http://localhost:3001', 'http://localhost:3000'],
    credentials: true,
  });

  app.use(httpLogger);

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();