const copy = {
  en:['Search by meaning','Searching by meaning…','Showing related results','Semantic search unavailable.'],
  fa:['جست‌وجو بر اساس معنا','در حال جست‌وجوی معنایی…','نتایج مرتبط','جست‌وجوی معنایی در دسترس نیست.'],
  ps:['د مانا له مخې لټون','د مانا له مخې لټون روان دی…','اړوندې پایلې','د مانا له مخې لټون نشته.'],
};
export const semanticCopy = language => copy[language] ?? copy.en;

export async function searchByMeaning(query, rows) {
  const worker = new Worker(new URL('./research-semantic-worker.js', import.meta.url), {type:'module'});
  try {
    const scores = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Semantic search timed out')), 45000);
      const finish = callback => value => {clearTimeout(timer); callback(value);};
      worker.onmessage = finish(({data}) => data.unavailable ? reject(Error('Semantic search unavailable')) : resolve(data.scores));
      worker.onerror = finish(() => reject(Error('Semantic worker unavailable')));
      worker.postMessage({
        query:query.trim().slice(0,256),
        passages:rows.map(row => [row.title,row.provider,row.country,...row.degrees].join(' ').slice(0,512)),
      });
    });
    if (!Array.isArray(scores) || scores.length !== rows.length || !scores.every(Number.isFinite)) throw Error('Invalid semantic scores');
    return rows.map((row,index) => ({id:row.id,score:scores[index]}))
      .sort((left,right) => right.score-left.score)
      .slice(0,5).map(row => row.id);
  } finally {
    worker.terminate();
  }
}
