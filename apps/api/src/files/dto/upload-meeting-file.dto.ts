import { IsEnum } from 'class-validator';
import { MeetingFileCategory } from '../files.repository';

export class UploadMeetingFileQueryDto {
  @IsEnum(MeetingFileCategory, {
    message: 'category должен быть RECORDING или ATTACHMENT',
  })
  category: MeetingFileCategory;
}
