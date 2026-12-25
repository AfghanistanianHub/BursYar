// The public test site never needs author identities, audit records, evidence notes or service policy.
export function publicEdition(rows) {
  const output = []
  for (const { kind, id, version, data } of rows) {
    if (
      ![
        'page',
        'theme',
        'image',
        'translation',
        'scholarship',
        'notice',
      ].includes(kind)
    )
      continue
    if (kind === 'notice' && data.audience === 'students') continue
    const value =
      kind === 'scholarship'
        ? Object.fromEntries(
            ['en', 'fa', 'ps', 'provider', 'deadline', 'source'].map((key) => [
              key,
              data[key],
            ]),
          )
        : data
    output.push({ kind, id, version, data: value })
  }
  return output
}
