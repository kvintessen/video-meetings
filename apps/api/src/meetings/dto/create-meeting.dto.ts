import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export const MEETING_TITLE_MAX_LENGTH = 200;

const trimTitle = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateMeetingDto {
  @Transform(trimTitle)
  @IsString()
  @MinLength(1, { message: 'название встречи обязательно' })
  @MaxLength(MEETING_TITLE_MAX_LENGTH, {
    message: `название встречи не должно превышать ${MEETING_TITLE_MAX_LENGTH} символов`,
  })
  title: string;
}
