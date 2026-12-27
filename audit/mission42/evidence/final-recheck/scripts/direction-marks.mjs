const {extractAcademicClaims:x}=await import(process.argv[2]+'/engine/academic-parser.js');
for(const t of ['\u200ECumulative GPA: 3.27 / 4.00\u200F','\u200F\u202ACumulative GPA: 3.27 / 4.00\u202C','Cumulative GPA:\u200E 3.27\u200F / 4.00'])console.log(JSON.stringify(t),JSON.stringify(x(t)).slice(0,260));
