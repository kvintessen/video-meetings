import { IsString, MaxLength, MinLength } from 'class-validator';

export const MEETING_TITLE_MAX_LENGTH = 200;

export class CreateMeetingDto {
  @IsString()
  @MinLength(1, { message: 'название встречи обязательно' })
  @MaxLength(MEETING_TITLE_MAX_LENGTH, {
    message: `название встречи не должно превышать ${MEETING_TITLE_MAX_LENGTH} символов`,
  })
  title: string;
}
