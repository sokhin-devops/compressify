import { Pipe, PipeTransform } from '@angular/core';
import { formatDuration } from '../../media/utils/format';

/** `{{ seconds | duration }}` → "1:05". */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(seconds: number | null | undefined): string {
    return formatDuration(seconds ?? undefined);
  }
}
