/** `day/month/year` в русской локали — дата встречи, дата загрузки файла и т.п. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}
