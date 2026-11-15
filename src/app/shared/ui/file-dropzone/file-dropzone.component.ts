import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { filesFromDataTransfer, isFileDrag } from '../../utils/dropped-files';

let nextDropzoneId = 0;

/**
 * Drop area for files: drag and drop (folders included), click or keyboard to
 * browse, and paste (Ctrl/Cmd+V) anywhere on the page when `paste` is on.
 * Emits every chosen file; the receiver decides which ones it accepts.
 */
@Component({
  selector: 'app-file-dropzone',
  imports: [TranslocoPipe],
  templateUrl: './file-dropzone.component.html',
  styleUrl: './file-dropzone.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:paste)': 'onPaste($event)' },
})
export class FileDropzoneComponent {
  /** `accept` attribute of the file picker, e.g. 'image/*'. */
  readonly accept = input.required<string>();
  /** Already translated. */
  readonly title = input.required<string>();
  readonly hint = input<string>();
  readonly icon = input('pi pi-cloud-upload');
  /** One-line layout once files have been added. */
  readonly compact = input(false);
  readonly paste = input(true);
  readonly files = output<File[]>();

  protected readonly hintId = `dropzone-hint-${nextDropzoneId++}`;
  protected readonly dragging = signal(false);
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');
  private dragDepth = 0;

  protected browse(): void {
    this.picker().nativeElement.click();
  }

  protected onPicked(): void {
    const element = this.picker().nativeElement;
    const files = Array.from(element.files ?? []);
    // Reset so choosing the same file again still fires `change`.
    element.value = '';
    if (files.length > 0) this.files.emit(files);
  }

  protected onDragEnter(event: DragEvent): void {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    this.dragDepth++;
    this.dragging.set(true);
  }

  protected onDragOver(event: DragEvent): void {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }

  protected onDragLeave(): void {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) this.dragging.set(false);
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    if (!event.dataTransfer || !isFileDrag(event)) return;
    event.preventDefault();
    this.dragDepth = 0;
    this.dragging.set(false);
    const files = await filesFromDataTransfer(event.dataTransfer);
    if (files.length > 0) this.files.emit(files);
  }

  protected onPaste(event: ClipboardEvent): void {
    if (!this.paste()) return;
    const target = event.target as HTMLElement | null;
    // Leave normal pasting into text fields alone.
    if (target?.closest('input, textarea, [contenteditable="true"]')) return;
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length > 0) {
      event.preventDefault();
      this.files.emit(files);
    }
  }
}
