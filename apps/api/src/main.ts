import 'reflect-metadata'
import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import compression from 'compression'
import helmet from 'helmet'
import { AppModule } from './app.module'
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true })
  app.use(helmet()).use(compression())
  app.enableCors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','), credentials: true })
  app.setGlobalPrefix('api')
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }))
  const docs = new DocumentBuilder().setTitle('Easy Cafe API').setDescription('Tenant-scoped cafe operations API').setVersion('1.0').build()
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, docs))
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0')
}
bootstrap()
