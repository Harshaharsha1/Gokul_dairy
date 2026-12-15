export function buildCsvContent(header, rows) {
  const lines = [header, ...rows].map((row) =>
    row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')
  );
  return `\uFEFF${lines.join('\r\n')}`;
}

export function formatCsvTimestamp(value) {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function downloadCsvFile(filename, header, rows) {
  const csv = buildCsvContent(header, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
