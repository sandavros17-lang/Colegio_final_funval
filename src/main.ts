import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function iniciarAplicacion() {
  const app = await NestFactory.create(AppModule);

  const configuracionSwagger = new DocumentBuilder()
    .setTitle('SGAF API')
    .setDescription('Sistema de Gestion Academica y Financiera')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const documento = SwaggerModule.createDocument(app, configuracionSwagger);
  SwaggerModule.setup('api/cole', app, documento);

  await app.listen(process.env.PORT ?? 3000);
}

iniciarAplicacion();