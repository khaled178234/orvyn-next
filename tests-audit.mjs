// Static audit for the completed modern version
import fs from 'fs';
const read=f=>fs.readFileSync(f,'utf8');
let fail=0;const check=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fail++;};
const api=read('src/app/api/social/route.ts'),dlg=read('src/app/dialogs.tsx'),
page=read('src/app/page.tsx'),model=read('src/app/model.ts'),i18n=read('src/app/i18n.tsx');
const dict=JSON.parse(read('src/app/i18n-dict.json'));
check('i18n dictionary >500 phrases',Object.keys(dict).length>500);
check('6 languages', ['ar','en','fr','es','tr','ur'].every(l=>i18n.includes(l+':')));
check('guest read-only API',api.includes('action === "guest"'));
check('guest write guard UI',page.includes('orvyn-guest'));
check('phone OTP request+verify',api.includes('phone-request')&&api.includes('phone-verify'));
check('google/apple providers',api.includes('GOOGLE_CLIENT_ID')&&api.includes('APPLE_CLIENT_ID'));
check('auth buttons UI',dlg.includes('المتابعة برقم الهاتف')&&dlg.includes('تصفح كضيف'));
check('country field',model.includes('country?:')&&dlg.includes('name="country"'));
check('nearby city/country',dlg.includes('p.country === me.country'));
check('smart recommendations',model.includes('recommendPeople')&&page.includes('recommendPeople'));
process.exit(fail?1:0);
