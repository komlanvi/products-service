import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { EnvironmentVariables } from './config/env.config.js';

export function configureApp(app: INestApplication): void {
  const configService =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const swaggerEnabled = configService.get('SWAGGER_ENABLED', { infer: true });

  app.use(
    helmet({
      // Swagger UI uses inline scripts/styles; enforce Helmet's default CSP when docs are disabled.
      contentSecurityPolicy: swaggerEnabled ? false : undefined,
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Products Service API')
      .setDescription(
        'E-commerce products microservice built with NestJS, Sequelize, and MySQL.',
      )
      .setVersion('1.0.0')
      .addTag('products')
      .build();

    SwaggerModule.setup('docs', app, () =>
      SwaggerModule.createDocument(app, swaggerConfig),
    );
  }

  app.enableShutdownHooks();
}
