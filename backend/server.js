import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import dotenv from 'dotenv';
import apiRoutes from './routes/api.js';

dotenv.config();

const fastify = Fastify({
  logger: true
});

// Configure CORS
await fastify.register(cors, {
  origin: '*', // In production, limit this to the specific frontend origin
  methods: ['GET', 'POST', 'PUT', 'DELETE']
});

// Configure Multipart for File Uploads (limit file size to 25MB)
await fastify.register(multipart, {
  limits: {
    fieldNameSize: 100, // Max field name size in bytes
    fieldSize: 100,     // Max field value size in bytes
    fields: 10,         // Max number of non-file fields
    fileSize: 25 * 1024 * 1024, // 25MB
    files: 2            // Max number of file fields (questions and solutions)
  }
});

// Register API Routes
await fastify.register(apiRoutes, { prefix: '/api' });

const port = process.env.PORT || 5000;
const start = async () => {
  try {
    await fastify.listen({ port, host: '127.0.0.1' });
    console.log(`Server is running on port ${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
