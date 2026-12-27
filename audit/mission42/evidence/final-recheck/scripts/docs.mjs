export const COURSES=[['MTH 101','3','A','12.0'],['PHY 110','4','B+','13.2'],['CHM 120','4','B','12.0'],['ENG 105','2','A-','7.4'],['CSC 210','3','A','12.0'],['STA 230','3','B','9.0'],['ECO 150','3','C+','6.9'],['HIS 140','2','B-','5.4'],['BIO 115','4','A','16.0'],['CSC 340','3','B+','9.9'],['MTH 220','3','A-','11.1'],['CSC 410','3','A','12.0']];
const L=(t,o={})=>({t,...o});
export const DOCS={
 'en-certificate':{truth:{gpa:3.27,scale:4},lines:['HERAT INVENTED UNIVERSITY','This is to certify that','the student named below has completed','Degree: Bachelor of Science','Cumulative GPA: 3.27 / 4.00','Date of issue: 14 July 2025']},
 'en-transcript-table':{truth:{gpa:3.52,scale:4},table:COURSES,lines:['HERAT INVENTED UNIVERSITY','Academic Transcript'],after:['Cumulative GPA: 3.52 / 4.00']},
 'en-table-continuation':{truth:{},table:COURSES,lines:[],after:[]},
 'en-marks-sheet':{truth:{},lines:['101  3  78  B','102  4  85  A','103  3  91  A','104  2  66  C','105  3  74  B','Total 15  394']},
 'en-ielts':{truth:{overall:6.5},lines:['IELTS Test Report Form','IELTS Academic: overall 6.5, listening 7.0, reading 6.5, writing 6.0, speaking 6.5','Test date 12 May 2025']},
 'en-faded':{truth:{gpa:3.27,scale:4},ink:'#a9a59c',lines:['HERAT INVENTED UNIVERSITY','Degree: Bachelor of Science','Cumulative GPA: 3.27 / 4.00','Date of issue: 14 July 2025']},
 'fa':{truth:{gpa:3.61,scale:4},rtl:true,lines:['دانشگاه نمونه هرات','کارنامه تحصیلی','مدرک: لیسانس علوم','معدل: ۳٫۶۱ از ۴','تاریخ صدور: ۱۴۰۴']},
 'ps':{truth:{gpa:3.18,scale:4},rtl:true,lines:['د هرات نمونه يي پوهنتون','د زده کوونکي پاڼه','د زده کړې کچه: لېسانس','اوسط: ۳٫۱۸ له ۴','نېټه: ۱۴۰۴']},
 'mixed-en-fa':{truth:{gpa:3.27,scale:4},lines:['HERAT INVENTED UNIVERSITY','Degree: Bachelor of Science','Cumulative GPA: 3.27 / 4.00',L('دانشگاه نمونه هرات',{rtl:true}),L('مدرک: لیسانس علوم',{rtl:true})]},
 'mixed-conflict':{truth:{conflict:true},lines:['HERAT INVENTED UNIVERSITY','Cumulative GPA: 3.27 / 4.00',L('دانشگاه نمونه هرات',{rtl:true}),L('معدل: ۲٫۹۱ از ۴',{rtl:true})]},
 'arabic-unmarked':{truth:{},rtl:true,lines:['وزارت معارف','شهادت نامه','ولایت هرات','محمد احمد']}
};
export async function render(h,d,{blur=0,rot=0}={}){const p=await (await h.browser.newContext()).newPage();const r=await p.evaluate(({d,blur,rot})=>{const c=document.createElement('canvas');c.width=1275;c.height=1650;const g=c.getContext('2d');g.fillStyle='#f6f3ec';g.fillRect(0,0,1275,1650);if(rot){g.translate(637,825);g.rotate(rot*Math.PI/180);g.translate(-637,-825);}if(blur)g.filter=`blur(${blur}px)`;g.fillStyle=d.ink??'#222';let y=160;const put=(l)=>{const o=typeof l==='string'?{t:l}:l;const rtl=o.rtl??d.rtl;g.direction=rtl?'rtl':'ltr';g.textAlign=rtl?'right':'left';g.font=rtl?'36px sans-serif':(o.t.length>60?'26px serif':'32px serif');g.fillText(o.t,rtl?1180:90,y);y+=72;};(d.lines??[]).forEach(put);if(d.table){g.direction='ltr';g.textAlign='left';g.font='28px serif';for(const row of d.table){row.forEach((v,i)=>g.fillText(v,90+[0,300,480,660][i],y));y+=54;}y+=30;}(d.after??[]).forEach(put);return c.toDataURL('image/jpeg',.9).split(',')[1];},{d,blur,rot});await p.context().close();return Buffer.from(r,'base64');}
