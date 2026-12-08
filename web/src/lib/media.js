export function findAudioFile(text, files) {
  const normalize = value => value.toLowerCase().replace(/ /g, '_')
  const extensions = ['mp3', 'wav']
  for (const ext of extensions) {
    const exact = files.find(name => name === `${text}.${ext}`)
    if (exact) return exact
  }
  return files.find(name => extensions.some(ext => normalize(name) === `${normalize(text)}.${ext}`))
}
