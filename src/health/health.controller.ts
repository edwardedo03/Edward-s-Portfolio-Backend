import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  checkHealth() {
    return {
      status: 'success',
      message: 'Portfolio Backend is running!',
      timestamp: new Date().toISOString(),
    };
  }
}
