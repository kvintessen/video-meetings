import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
// isolatedModules + emitDecoratorMetadata: тип в декорированной сигнатуре
// нужно импортировать через `import type`
import type { JwtPayload } from '../auth/dto/auth-response.dto';
import type { UploadTokenResponse } from '../auth/dto/upload-token.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UploadTokenService } from '../auth/upload-token.service';
import { AddParticipantCommand, CreateMeetingCommand } from './commands';
import { AddParticipantDto } from './dto/add-participant.dto';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { MeetingResponse, toMeetingResponse } from './dto/meeting-response.dto';
import { MeetingParticipantGuard } from './guards/meeting-participant.guard';
import { GetMeetingQuery } from './queries';

@Controller('meetings')
export class MeetingsController {
  constructor(
    private readonly commands: CommandBus,
    private readonly queries: QueryBus,
    private readonly uploadTokens: UploadTokenService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() { title }: CreateMeetingDto,
  ): Promise<MeetingResponse> {
    const meeting = await this.commands.execute(
      new CreateMeetingCommand(title, user.sub),
    );

    return toMeetingResponse(meeting);
  }

  @Get(':meetingId')
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  async getOne(
    @Param('meetingId') meetingId: string,
  ): Promise<MeetingResponse> {
    const meeting = await this.queries.execute(new GetMeetingQuery(meetingId));

    if (!meeting) {
      // Гонка с удалением встречи между guard'ом и запросом: маловероятно,
      // но отвечаем так же, как guard, а не 200 с пустым телом.
      throw new NotFoundException('Встреча не найдена');
    }

    return toMeetingResponse(meeting);
  }

  @Post(':meetingId/participants')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  async addParticipant(
    @Param('meetingId') meetingId: string,
    @Body() { email }: AddParticipantDto,
  ): Promise<MeetingResponse> {
    const meeting = await this.commands.execute(
      new AddParticipantCommand(meetingId, email),
    );

    return toMeetingResponse(meeting);
  }

  @Post(':meetingId/upload-token')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, MeetingParticipantGuard)
  async issueUploadToken(
    @CurrentUser() user: JwtPayload,
    @Param('meetingId') meetingId: string,
  ): Promise<UploadTokenResponse> {
    return this.uploadTokens.issue(user.sub, meetingId);
  }
}
