import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('app')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Get the API welcome message' })
  @ApiResponse({
    status: 200,
    description: 'Welcome message successfully retrieved',
  })
  getHello(): string {
    return this.appService.getHello();
  }
}
