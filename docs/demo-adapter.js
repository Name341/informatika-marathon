/* Local-only adapter. Data never leaves this browser and is not an account service. */
(() => {
const KEY='kodmarathon_demo_v1';
const svg=(title,body)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="320"><rect width="100%" height="100%" fill="white"/><text x="45" y="72" font-size="25" font-family="Arial" font-weight="bold">${title}</text><text x="45" y="135" font-size="22" font-family="Arial">${body}</text></svg>`);
const seed=()=>({users:[{id:'teacher',name:'Демо-преподаватель',role:'teacher',email:'teacher@demo.local'},{id:'student',name:'Демо-ученик',role:'student',email:'student@demo.local'}],classes:[{id:'class1',name:'11 А',code:'CLASS11',owner:'teacher',members:['student']}],marathons:[{id:'m1',title:'Первая часть ЕГЭ',description:'Демонстрационный марафон: попробуйте пройти задания и посмотрите статистику.',code:'START11',owner:'teacher',members:['student'],tasks:[{id:'t1',title:'Задание 1. Числа',answer:'42',imageUrl:svg('Задание 1','Найдите значение выражения: 6 × 7.'),files:[]},{id:'t2',title:'Задание 2. Системы счисления',answer:'8',imageUrl:svg('Задание 2','Переведите число 1000 из двоичной системы в десятичную.'),files:[]}]}],attempts:[]});
function load(){try{return JSON.parse(localStorage.getItem(KEY))||seed()}catch{return seed()}}
function save(db){try{localStorage.setItem(KEY,JSON.stringify(db))}catch{throw Error('Память браузера заполнена. Для демо используйте небольшие файлы.') }}
const id=()=>crypto.randomUUID();
const fail=(s)=>{throw Error(s)};
const dataFile=file=>new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Не удалось прочитать файл'));r.readAsDataURL(file)});
window.demoApi=async (path,options={})=>{let db=load(),method=options.method||'GET',body=options.body||{},token=sessionStorage.getItem('marathon_token')||'',user=db.users.find(u=>'demo:'+u.id===token),parts=path.split('?')[0].split('/').filter(Boolean),qs=new URLSearchParams(path.split('?')[1]||'');
if(path==='/me')return {user:user||null};if(path==='/logout')return {};
if(!user)fail('Выберите демонстрационную роль.');
const teacher=()=>{if(user.role!=='teacher')fail('Доступно преподавателю')};
const mine=m=>m.owner===user.id||m.members.includes(user.id);
const current=m=>{let completed=new Set(db.attempts.filter(a=>a.marathon===m.id&&a.user===user.id&&a.status==='correct').map(a=>a.task));return m.tasks.find(t=>!completed.has(t.id))?.id||null};
const taskView=(m,t)=>({id:t.id,title:t.title,position:m.tasks.indexOf(t)+1,imageUrl:user.role==='teacher'||t.id===current(m)||db.attempts.some(a=>a.user===user.id&&a.task===t.id&&a.status==='correct')?t.imageUrl:null,files:t.id===current(m)||user.role==='teacher'?t.files:[],completed:db.attempts.some(a=>a.user===user.id&&a.task===t.id&&a.status==='correct')});
const summary=m=>({id:m.id,title:m.title,description:m.description,code:m.code,taskCount:m.tasks.length,completedCount:db.attempts.filter(a=>a.user===user.id&&a.marathon===m.id&&a.status==='correct').length});
if(parts[0]==='classes'){
 if(parts.length===1&&method==='GET')return {classes:db.classes.filter(c=>c.owner===user.id||c.members.includes(user.id)).map(c=>({...c,studentCount:c.members.length}))};
 if(parts.length===1&&method==='POST'){teacher();let c={id:id(),name:String(body.name||'').trim(),code:Math.random().toString(36).slice(2,8).toUpperCase(),owner:user.id,members:[]};if(!c.name)fail('Укажите название класса');db.classes.push(c);save(db);return {class:c}}
 if(parts[1]==='join'&&method==='POST'){if(user.role!=='student')fail('Вступить в класс может ученик');let c=db.classes.find(c=>c.code.toUpperCase()===String(body.code||'').toUpperCase());if(!c)fail('Класс с таким кодом не найден');if(!c.members.includes(user.id))c.members.push(user.id);save(db);return {class:c}}
}
if(parts[0]==='marathons'){
 if(parts.length===1&&method==='GET')return {marathons:db.marathons.filter(mine).map(summary)};
 if(parts.length===1&&method==='POST'){teacher();let m={id:id(),title:String(body.title||'').trim(),description:String(body.description||''),code:Math.random().toString(36).slice(2,8).toUpperCase(),owner:user.id,members:[],tasks:[]};if(!m.title)fail('Укажите название');db.marathons.push(m);save(db);return {marathon:summary(m)}}
 if(parts[1]==='join'&&method==='POST'){if(user.role!=='student')fail('Вступить в марафон может ученик');let m=db.marathons.find(m=>m.code.toUpperCase()===String(body.code||'').toUpperCase());if(!m)fail('Марафон с таким кодом не найден');if(!m.members.includes(user.id))m.members.push(user.id);save(db);return {marathon:summary(m)}}
 let m=db.marathons.find(m=>m.id===parts[1]);if(!m||!mine(m))fail('Марафон не найден');
 if(parts.length===2&&method==='GET')return {marathon:{...summary(m),tasks:m.tasks.map(t=>taskView(m,t)),currentTaskId:current(m)}};
 if(parts[2]==='tasks'&&method==='POST'){teacher();if(m.owner!==user.id)fail('Нет доступа');let image=body.get('image');if(!image?.size)fail('Добавьте изображение');let files=body.getAll('files[]').filter(f=>f.size);if(image.size+files.reduce((s,f)=>s+f.size,0)>2*1024*1024)fail('В демо общий размер файлов не должен превышать 2 МБ');let task={id:id(),title:String(body.get('title')||'').trim(),answer:String(body.get('answer')||'').trim(),imageUrl:await dataFile(image),files:[]};for(let f of files)task.files.push({id:id(),name:f.name,url:await dataFile(f)});if(!task.title||!task.answer)fail('Заполните название и ответ');m.tasks.push(task);save(db);return {task:taskView(m,task)}}
 if(parts[2]==='attempt'&&method==='POST'){if(user.role!=='student')fail('Доступно ученику');let t=m.tasks.find(t=>t.id===body.taskId);if(!t||t.id!==current(m))fail('Задание ещё не открыто');let a=String(body.answer||'').trim(),normalized=a.toLowerCase(),status=normalized==='сдаюсь'?'gave_up':normalized==='не знаю'?'unknown':a===t.answer?'correct':'incorrect';db.attempts.push({id:id(),marathon:m.id,user:user.id,task:t.id,status});save(db);return {status,currentTaskId:current(m)}}
 if(parts[2]==='stats'&&method==='GET'){teacher();if(m.owner!==user.id)fail('Нет доступа');let classId=qs.get('classId');return {tasks:m.tasks.map((t,i)=>({id:t.id,title:t.title,position:i+1})),students:db.users.filter(u=>u.role==='student'&&m.members.includes(u.id)&&(!classId||db.classes.some(c=>c.id===classId&&c.members.includes(u.id)))).map(u=>({id:u.id,name:u.name,classNames:db.classes.filter(c=>c.owner===user.id&&c.members.includes(u.id)).map(c=>c.name),attempts:Object.fromEntries(m.tasks.map(t=>{let a=db.attempts.filter(a=>a.user===u.id&&a.marathon===m.id&&a.task===t.id);return [t.id,{count:a.length,flags:[...new Set(a.filter(x=>['gave_up','unknown'].includes(x.status)).map(x=>x.status==='gave_up'?'сдаюсь':'не знаю'))],completed:a.some(x=>x.status==='correct')}]}))}))}}
}
fail('Операция в демо недоступна');
};
})();

