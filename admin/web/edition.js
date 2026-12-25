// Render only the local, reviewed projection. Never insert authored markup.
export function edition(parent, records, lang, audience) {
  const node = (tag, text) =>
    Object.assign(document.createElement(tag), { textContent: text })
  const theme = records.find((r) => r.kind === 'theme')?.data
  const frame = node('div', '')
  parent.replaceChildren(frame)
  if (theme) {
    const font = { en: 'english', fa: 'dari', ps: 'pashto' }[lang]
    Object.assign(frame.style, {
      backgroundColor: theme.background,
      color: theme.text,
      fontFamily: theme[font],
      fontSize: theme.body + 'px',
      lineHeight: theme.leading,
      maxWidth: theme.width + 'px',
      padding: theme.spacing + 'px',
    })
  }
  const title = node('h2', 'BursYar')
  const footer = node('div', 'BursYar')
  const pages = node('div', '')
  if (theme) {
    title.style.borderBottom =
      theme.header === 'ruled' ? '1px solid ' + theme.border : ''
    footer.style.borderTop =
      theme.footer === 'ruled' ? '1px solid ' + theme.border : ''
    Object.assign(title.style, {
      fontFamily: 'inherit',
      fontSize: theme.heading + 'px',
      fontWeight: theme.weight,
      color: theme.primary,
    })
    footer.style.color = theme.secondary
    if (theme.layout === 'columns') pages.className = 'grid'
  }
  frame.append(title, pages, footer)
  for (const { kind, data: d } of records.sort(
    (a, b) => (+a.data.order || 0) - (+b.data.order || 0),
  )) {
    if (
      kind === 'theme' ||
      d.visible === 'no' ||
      (d.audience && d.audience !== 'everyone' && d.audience !== audience)
    )
      continue
    const item = node('article', d[lang])
    if (theme)
      Object.assign(item.style, {
        border:
          theme.card === 'outlined' ? '1px solid ' + theme.border : 'none',
        padding: theme.spacing + 'px',
        borderRadius: theme.radius + 'px',
      })
    if (kind === 'image') {
      const image = node('img', '')
      image.src = d.png
      image.alt = d[lang]
      item.replaceChildren(image)
    }
    if (kind === 'notice' && theme)
      item.style.color = d.category === 'alert' ? theme.error : theme.accent
    if (kind === 'scholarship') {
      const link = node('a', d.provider)
      link.href = d.source
      link.rel = 'noreferrer noopener'
      link.target = '_blank'
      if (theme)
        Object.assign(link.style, {
          backgroundColor: theme.button,
          color: 'white',
          padding: '0.4em',
          borderRadius: theme.buttons === 'rounded' ? '1em' : '0',
        })
      item.append(node('p', d.deadline), link)
    }
    if (d.section === 'footer') footer.replaceChildren(item)
    else pages.append(item)
  }
}
