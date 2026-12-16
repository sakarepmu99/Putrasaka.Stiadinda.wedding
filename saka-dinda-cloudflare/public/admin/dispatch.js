function setupDispatch(root,seed,api) {
  'use strict';
  const $=id=>root.querySelector('#send'+id);
  const norm=s=>String(s??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('id-ID');
  const key='putrasaka.dispatch.v1'+(seed?'.file':'');
  const initial="Kepada Yth.\n{nama}\n\nAssalamu’alaikum warahmatullahi wabarakatuh.\n\nDengan penuh kebahagiaan, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri pernikahan kami, Putrasaka & Stia Dinda, pada Sabtu, 16 Januari 2027.\n\nSilakan buka undangan berikut untuk melihat detail acara dan mengonfirmasi kehadiran.\n{link}\n\nKehadiran dan doa restu Bapak/Ibu/Saudara/i akan sangat berarti bagi kami.\n\nWassalamu’alaikum warahmatullahi wabarakatuh.\n\nSalam hangat,\nPutrasaka & Stia Dinda";
  const valid=t=>typeof t==='string'&&t.length<=1600&&['{nama}','{link}'].every(tag=>t.split(tag).length===2);
  const link=r=>'https://putrasaka-stiadinda-wedding.pages.dev/?to='+encodeURIComponent(r.name);
  const photoInitial="Assalamu’alaikum Warahmatullahi Wabarakatuh.\nKepada Yth.\n[Tamu Undangan]\n\nTanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara pernikahan putra & putri kami:\n\nNovian Putrasaka Nugraha\ndengan\nStia Dinda Ayu Paradillah\n\nYang insyaAllah akan dilaksanakan pada:\n* Hari/Tanggal: Sabtu, 16 Januari 2027\n* Akad Nikah: Pukul 09.00 - 10.00 WIB\n* Resepsi: Pukul 10.30 - 13.00 WIB\n* Tempat: Masjid Jami’ Al Muhajirin RRB\n(Rusunawa Rawabebek, RT 001/RW 17, Kel. Pulo Gebang, Kec. Cakung, Jakarta Timur)\n\n📍 Petunjuk Arah (Google Maps):\nhttps://maps.app.goo.gl/2Uf5DSwpfhHcvVqp6\n\nMerupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu kepada kedua mempelai. Atas perhatian dan kehadirannya, kami ucapkan terima kasih.\n\nWassalamu’alaikum Warahmatullahi Wabarakatuh.\n\nHormat kami,\nKel. Bapak Sarwono (Saka) & Kel. Bapak Tugiman (Dinda)";
  const photoTag=/\[Tamu Undangan\]|\{nama\}/g;
  const validPhoto=t=>typeof t==='string'&&t.length<=1600&&t.match(photoTag)?.length===1&&!/\{link\}|putrasaka-stiadinda-wedding\.pages\.dev/i.test(t);
  const titles={paper:'Print',link:'Digital Link',photo:'Digital Foto',other:'Cek tipe'};
  function channel(r){
    const type=norm(r.type);
    if(type==='hard cover'||type==='soft cover')return 'paper';
    if(type!=='digital')return 'other';
    return norm(r.group)==='papa dinda'?'photo':'link';
  }
  let selected='', side='', drafts, files=[], urls=[], defaultPhoto=null;
  const linkSide=r=>norm(r.group).match(/^(saka|dinda)\b/)?.[1]||'other';
  const inScope=r=>(!selected||channel(r)===selected)&&
    (selected!=='link'||!side||linkSide(r)===side);
  const message=r=>{
    if(channel(r)==='photo')return state.photoTemplate.replace(photoTag,()=>r.name);
    if(channel(r)==='link')return state.template.replace(/\{(nama|link)\}/g,(_,k)=>k==='nama'?r.name:link(r));
    return '';
  };
  function digits(s) {
    const n=s.replace(/[\s().-]/g,'').replace(/^\+/,'').replace(/^08/,'628').replace(/^8/,'628');
    return /^[1-9]\d{7,14}$/.test(n)?n:'';
  }
  const target=(r,phone)=>'https://wa.me/'+digits(phone)+'?text='+encodeURIComponent(message(r));
  const fresh=()=>({rows:seed?seed.map(r=>({...r})):[],template:initial,photoTemplate:photoInitial});
  let state=fresh(), page=0, active=null, results=null;
  const limit=24;
  const warn=s=>$('Alert').textContent=s;
  function check(data) {
    if(!valid(data?.template)||!validPhoto(data.photoTemplate??photoInitial)||!Array.isArray(data.rows)||data.rows.length>5000)
      throw Error('Gunakan daftar berisi 1 hingga 5.000 nama atau cadangan yang valid.');
    const seen=new Set();
    const rows=data.rows.map(r=>{
      if(!r||!Number.isSafeInteger(r.row)||r.row<=0||seen.has(r.row)||typeof r.sent!=='boolean'||
        ['no','name','group','type','phone'].some(k=>typeof r[k]!=='string'||r[k].length>300)||!norm(r.name))
        throw Error('Periksa data tamu di baris '+r?.row+'.');
      seen.add(r.row);
      return {row:r.row,no:r.no,name:r.name.trim(),type:r.type,group:r.group,phone:r.phone.trim(),sent:r.sent};
    });
    return {rows,template:data.template,photoTemplate:data.photoTemplate??photoInitial};
  }
  function save(){
    try {localStorage.setItem(key,JSON.stringify(state));}
    catch {warn('Browser tidak dapat menyimpan perubahan. Klik Cadangkan sebelum keluar.');}
  }
  try {const saved=localStorage.getItem(key);if(saved)state=check(JSON.parse(saved));}
  catch {warn('Data lokal tidak terbaca. Gunakan cadangan atau simpan perubahan sebelum keluar.');}
  // Keep the workbook local. Only inflate the index, shared string table and named worksheet.
  async function readSheet(file) {
    if(file.size>12*1024*1024) throw Error("Ukuran maksimum 12 MB.");
    const data=await file.arrayBuffer(), v=new DataView(data);
    const short=at=>v.getUint16(at,true), long=at=>v.getUint32(at,true);
    const decode=bytes=>new TextDecoder().decode(bytes);
    const entries=new Map();
    let end=data.byteLength-22;
    while(end>=0 && end>data.byteLength-65560 && long(end)!==0x06054b50)end--;
    if(end<0||long(end)!==0x06054b50||short(end+10)>3000)throw Error("Gunakan file .xlsx yang tidak diproteksi.");
    let pos=long(end+16);
    for(let i=0;i<short(end+10);i++) {
      if(long(pos)!==0x02014b50)throw Error("Arsip Excel rusak.");
      const n=short(pos+28);
      entries.set(decode(data.slice(pos+46,pos+46+n)),{offset:long(pos+42),size:long(pos+20),method:short(pos+10)});
      pos+=46+n+short(pos+30)+short(pos+32);
    }
    async function xml(path) {
      const entry=entries.get(path);
      if(!entry) throw Error("Berkas Excel tidak lengkap.");
      const {offset,size,method}=entry;
      const start=offset+30+short(offset+26)+short(offset+28);
      if(long(offset)!==0x04034b50 || start+size>data.byteLength)throw Error("Arsip Excel rusak.");
      let stream=new Blob([data.slice(start,start+size)]).stream();
      if(method===8){
        if(!window.DecompressionStream)throw Error("Buka dengan Chrome atau Safari terbaru.");
        stream=stream.pipeThrough(new DecompressionStream("deflate-raw"));
      }else if(method!==0)throw Error("Kompresi Excel tidak didukung.");
      const reader=stream.getReader(),decoder=new TextDecoder();
      let source="",length=0;
      while(true){
        const part=await reader.read(); if(part.done)break;
        length+=part.value.length;
        if(length>8*1024*1024){await reader.cancel();throw Error("Sheet terlalu besar.");}
        source+=decoder.decode(part.value,{stream:true});
      }
      source+=decoder.decode();
      if(/<!DOCTYPE|<!ENTITY/i.test(source))throw Error("Format Excel tidak didukung.");
      const doc=new DOMParser().parseFromString(source,"application/xml");
      if(doc.querySelector("parsererror"))throw Error("File Excel tidak dapat dibaca.");
      return doc;
    }
    const all=(node,tag)=>Array.from(node.getElementsByTagNameNS("*",tag));
    const wb=await xml("xl/workbook.xml");
    const sheet=all(wb,"sheet").find(s=>norm(s.getAttribute("name"))==="daftar undangan");
    if(!sheet)throw Error("Sheet Daftar Undangan tidak ditemukan. Sheet PRINT tidak diimpor.");
    const rid=sheet.getAttribute("r:id")||sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id");
    const rel=all(await xml("xl/_rels/workbook.xml.rels"),"Relationship").find(r=>r.getAttribute("Id")===rid);
    const path=new URL(rel?.getAttribute("Target")||"", "https://local.invalid/xl/").pathname.slice(1);
    if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))throw Error("Sheet tidak valid.");
    const str=n=>all(n,"t").map(t=>t.textContent).join("");
    const strings=entries.has("xl/sharedStrings.xml")?all(await xml("xl/sharedStrings.xml"),"si").map(str):[];
    const records=all(await xml(path),"row").map((row,i)=>{
      const fields={};
      for(const c of all(row,"c")){
        const col=c.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
        if(!col)continue;
        const t=c.getAttribute("t"),v=all(c,"v")[0]?.textContent||"";
        fields[col]=String(t==="s"?strings[Number(v)]||"":t==="inlineStr"?str(c):v).trim();
      }
      return {row:Number(row.getAttribute("r")||i+1),fields};
    });
    const heading=records.findIndex(r=>Object.values(r.fields).some(s=>norm(s)==="nama"));
    if(heading<0)throw Error("Kolom Nama tidak ditemukan.");
    const col=(...labels)=>Object.keys(records[heading].fields).find(k=>labels.includes(norm(records[heading].fields[k]).replace(/[^a-z]/g,"")));
    const id=col("no","nomor"),name=col("nama"),group=col("keterangan","kategori"),type=col("tipeundangan","jenisundangan","tipe"),phone=col("wa","nowa","nomorwa","whatsapp","nowhatsapp","nomorwhatsapp","nohp","nomorhp","notelp","nomortelepon");
    return records.slice(heading+1).filter(r=>r.fields[name]).map(({row,fields:f})=>({row,no:f[id]||"",name:f[name],group:f[group]||"",type:f[type]||"",phone:f[phone]||"",sent:false}));
  }

  function options(id,field,label,rows=state.rows){
    const counts=new Map();
    rows.forEach(r=>counts.set(r[field],(counts.get(r[field])||0)+1));
    $(id).replaceChildren(new Option(id==='Group'?'Kategori':label,''));
    for(const [v,n] of counts) $(id).add(new Option((v||'Tanpa '+label.split(' ')[1])+' ('+n+')','='+v));
  }
  function selectScope(kind,nextSide=''){
    selected=kind;side=nextSide;
    const rows=state.rows.filter(inScope);
    options('Type','type','Semua tipe',rows);
    options('Group','group','Semua keterangan',rows);
    $('Find').value='';
    page=0; render();
  }
  function reset(){
    $('Status').value='';
    selectScope('');
  }
  const sides=[...$('Sides').querySelectorAll('button')].map(button=>{
    button.onclick=()=>selectScope('link',button.dataset.side);
    return {button,label:button.textContent,id:button.dataset.side};
  });
  function drawSides(links){
    $('Sides').hidden=selected!=='link';
    if(selected!=='link')return;
    const bySide=index(links,linkSide);
    for(const {button,label,id} of sides){
      const rows=id?(bySide.get(id)||[]):links;
      const sent=rows.filter(r=>r.sent).length;
      button.hidden=id==='other'&&!rows.length;
      button.setAttribute('aria-pressed',String(id===side));
      button.setAttribute('aria-label',label+', '+sent+' dari '+rows.length+' sudah dikirim');
      button.replaceChildren(el('b','',label),el('span','',sent+' / '+rows.length));
    }
  }
  function el(tag,cls,txt){
    const node=document.createElement(tag);node.className=cls;node.textContent=txt;return node;
  }
  function index(rows,get){
    const m=new Map();
    for(const r of rows){const k=get(r);if(k){if(!m.has(k))m.set(k,[]);m.get(k).push(r);}}
    return m;
  }
  const guidance={
    paper:'Centang “Sudah diserahkan” saat undangan cetak sampai ke penerima.',
    photo:'Kirim foto terlebih dahulu, lalu kirim teks di chat yang sama. Centang setelah keduanya terkirim.',
    link:'Angka menunjukkan jumlah yang sudah dikirim dari total tamu. Centang setelah mengirim di WhatsApp.',
    other:'Periksa kolom Tipe Undangan di Excel. Gunakan Hard Cover, Soft Cover, atau Digital.'
  };
  function drawChannels(list){
    const buckets=index(list,channel);
    const panel=$('Channels');
    panel.hidden=!list.length;
    drawSides(buckets.get('link')||[]);
    const notes={paper:'Hard Cover dan Soft Cover',link:'Pilih Saka atau Dinda',photo:'Digital khusus Papa Dinda',other:'Tipe belum dikenali'};
    for(const [id,title] of Object.entries(titles)){
      const items=buckets.get(id)||[];
      let button=panel.querySelector('[data-kind="'+id+'"]');
      if(!button){
        button=el('button','','');
        button.dataset.kind=id;
        button.onclick=()=>selectScope(selected===id?'':id);
        panel.append(button);
      }
      button.hidden=id==='other'&&!items.length;
      button.setAttribute('aria-pressed',String(selected===id));
      const n=items.filter(r=>r.sent).length;
      const meter=el('progress','','');
      meter.max=items.length||1;meter.value=n;meter.setAttribute('aria-label',title);
      button.replaceChildren(el('b','',title),el('small','send-sub',notes[id]),el('strong','',n+' / '+items.length),meter,el('small','',(items.length-n)+' tersisa'));
      button.setAttribute('aria-label',title+', '+n+' dari '+items.length+' sudah dibagikan');
    }
    panel.style.gridTemplateColumns=buckets.has('other')?'repeat(2,minmax(0,1fr))':'';
  }
  let photoRequest;
  async function loadDefault(){
    if(defaultPhoto)return defaultPhoto;
    if(!photoRequest){
      photoRequest=fetch('/admin/undangan-keluarga-0127b31f.webp',{credentials:'omit',referrerPolicy:'no-referrer'}).then(async response=>{
        if(!response.ok)throw Error('File tidak tersedia');
        const data=await response.blob();
        if(data.size!==259490)throw Error('Foto tidak lengkap');
        return new File([data],'Undangan-Keluarga.webp',{type:'image/webp'});
      }).finally(()=>{photoRequest=null;});
    }
    return photoRequest;
  }
  // wa.me accepts a text draft. Prepare a clipboard image separately and
  // keep the system share sheet available for sending an actual attachment.
  let photoRevision=0, prepared=null;
  const canCopyPhoto=()=>!!(navigator.clipboard?.write && window.ClipboardItem);
  async function prepareImage(file){
    if(prepared?.source===file)return prepared;
    const img=new Image(),url=URL.createObjectURL(file);
    try{
      img.src=url;await img.decode();
      const canvas=document.createElement('canvas');
      const scale=Math.min(1,3000/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.round(img.naturalWidth*scale);
      canvas.height=Math.round(img.naturalHeight*scale);
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const encode=type=>new Promise(resolve=>canvas.toBlob(resolve,type,.95));
      const [png,jpeg]=await Promise.all([canCopyPhoto()?encode('image/png'):null,
        file.type==='image/webp'?encode('image/jpeg'):null]);
      return {source:file,png,attachment:jpeg?new File([jpeg],'Undangan-Keluarga.jpg',{type:'image/jpeg'}):file};
    }finally{URL.revokeObjectURL(url);}
  }
  const currentPhoto=rev=>rev===photoRevision&&$('Dialog').open&&active&&channel(active)==='photo';
  function clearGallery(){
    urls.forEach(url=>URL.revokeObjectURL(url));urls=[];
    $('Gallery').replaceChildren();
  }
  async function showPhotos(){
    const rev=++photoRevision;
    clearGallery();
    $('Share').hidden=$('ShareHelp').hidden=$('Direct').hidden=$('Remove').hidden=true;
    $('PhotoHelp').textContent='Menyiapkan foto…';
    try{
      if(!files.length){
        const image=await loadDefault();
        if(!currentPhoto(rev))return;
        defaultPhoto=image;files=[image];
      }
      const source=files[0];
      const ready=await prepareImage(source);
      if(!currentPhoto(rev))return;
      prepared=ready;
      const file=ready.attachment;
      const a=el('a','',''),img=el('img','','');
      const url=URL.createObjectURL(file);urls.push(url);
      a.href=img.src=url;a.download=file.name;img.alt='Undangan keluarga';
      a.append(img,el('span','','Unduh foto undangan'));
      $('Gallery').append(a);
      $('Remove').hidden=source===defaultPhoto;
      $('Choose').textContent='Ganti foto';
      $('Remove').textContent='Pakai foto awal';
      let share=false;
      try{share=!!navigator.share&&navigator.canShare({files:[file]});}catch{}
      $('Share').hidden=$('ShareHelp').hidden=!share;
      $('Direct').hidden=!ready.png;
      $('PhotoHelp').textContent=ready.png?
        'Tempel foto di WhatsApp (Ctrl+V di Windows), kirim, lalu kembali ke langkah 2.':
        'Unduh dan lampirkan foto di WhatsApp. Setelah mengirim foto, kembali ke langkah 2.';
      updateDirect();
    }catch{
      if(!currentPhoto(rev))return;
      $('PhotoHelp').textContent='Foto belum termuat. Coba lagi atau pilih foto dari perangkat.';
      $('Remove').textContent='Muat ulang foto awal';$('Remove').hidden=false;
    }
  }
  function updateDirect(){
    const phone=$('Phone').value.trim();
    const number=digits(phone);
    $('Direct').disabled=!!phone&&!number;
    $('Direct').textContent=phone?'Salin foto & buka WhatsApp ↗':'Salin foto';
    $('PhotoChat').hidden=!number;
    if(number)$('PhotoChat').href='https://wa.me/'+number;
    else $('PhotoChat').removeAttribute('href');
  }
  $('PhotoChat').onclick=e=>guard(e,active);
  $('Direct').onclick=async()=>{
    const rev=photoRevision, phone=$('Phone').value.trim();
    if($('Direct').disabled||!currentPhoto(rev)||!prepared?.png||$('Direct').hidden)return;
    if(active.sent&&!confirm('Sudah ditandai dikirim. Salin foto lagi?'))return;
    $('Direct').disabled=true;
    try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':prepared.png})]);
    }catch{
      if(currentPhoto(rev)){
        $('PhotoHelp').textContent='Foto gagal disalin. Unduh foto dan lampirkan di chat, atau gunakan menu berbagi jika tersedia.';
        updateDirect();
      }
      return;
    }
    if(!currentPhoto(rev))return;
    updateDirect();
    if(phone!==$('Phone').value.trim())return;
    $('PhotoHelp').textContent='Foto disalin. Tempel dan kirim di WhatsApp, lalu kembali ke langkah 2.';
    if(!phone)return;
    // Keep the dashboard open for the follow-up text. Never prefill step 1.
    const a=document.createElement('a');
    a.href=$('PhotoChat').href;a.rel='noopener noreferrer';a.target='_blank';
    document.body.append(a);a.click();a.remove();
  };
  $('Dialog').addEventListener('close',()=>{photoRevision++;clearGallery();});
  $('Choose').onclick=()=>$('Images').click();
  $('Images').onchange=()=>{
    const picked=Array.from($('Images').files);$('Images').value='';
    if(!picked.length)return;
    if(picked.length>1||picked.some(f=>!/^image\/(jpeg|png|webp)$/.test(f.type)||!f.size||f.size>12*1024*1024)){
      $('Note').textContent='Pilih satu foto JPG, PNG, atau WebP, maksimal 12 MB per foto.';return;
    }
    files=picked;$('Note').textContent='';showPhotos();
  };
  $('Remove').onclick=()=>{files=[];showPhotos();};
  $('Share').onclick=async()=>{
    const rev=photoRevision;
    if(!currentPhoto(rev)||$('Share').hidden||!prepared)return;
    if(active.sent&&!confirm('Sudah ditandai dikirim. Bagikan lagi?'))return;
    try{await navigator.share({files:[prepared.attachment]});}
    catch(err){if(currentPhoto(rev)&&err.name!=='AbortError')$('PhotoHelp').textContent='Gagal berbagi. Unduh foto dan lampirkan di chat WhatsApp.';}
  };
  const meta=r=>[r.type,r.group,'Baris '+r.row,r.phone].filter(Boolean).join(' · ');
  function guard(e,r){
    if(r.sent&&!confirm('Baris ini sudah ditandai dikirim. Buka WhatsApp lagi?'))e.preventDefault();
  }
  function render(){
    const list=state.rows, total=list.length, done=list.filter(r=>r.sent).length;
    const names=index(list,r=>norm(r.name)), phones=index(list,r=>digits(r.phone));
    const repeat=r=>names.get(norm(r.name)).length>1||(phones.get(digits(r.phone))||[]).length>1;
    const q=norm($('Find').value), status=$('Status').value;
    drawChannels(list);
    const filtered=list.filter(r=>inScope(r)&&
      (!$('Type').value||$('Type').value==='='+r.type)&&(!$('Group').value||$('Group').value==='='+r.group)&&
      (!q||norm([r.name,r.group,r.phone,digits(r.phone),r.type].join(' ')).includes(q))&&
      (!status||(status==='pending'&&!r.sent)||(status==='done'&&r.sent)||(status==='duplicate'&&repeat(r))||(status==='missing'&&!r.phone)));
    $('Total').textContent=total?total+' tamu · '+[...index(list,r=>r.type||'Tanpa tipe')].map(([k,v])=>v.length+' '+k).join(' · '):'Belum ada tamu';
    $('Count').textContent=done;
    $('Remain').textContent=(total-done)+' belum dibagikan';
    $('Bar').max=total||1;$('Bar').value=done;
    $('Guide').textContent=total?((guidance[selected]||'Pilih kategori di atas untuk melihat daftarnya. Centang setiap undangan setelah dibagikan.')+(results?' RSVP dicocokkan berdasarkan nama saja.':'')):'Pilih Impor Excel untuk membaca sheet Daftar Undangan atau memulihkan cadangan JSON. Data tetap di browser ini.';
    $('Backup').disabled=$('Match').disabled=!total;
    const pages=Math.max(1,Math.ceil(filtered.length/limit));
    page=Math.max(0,Math.min(page,pages-1));
    const start=page*limit, slice=filtered.slice(start,start+limit);
    $('Range').textContent=filtered.length?(start+1)+'–'+(start+slice.length)+' dari '+filtered.length+' tamu':'Tidak ada tamu yang cocok';
    $('Page').textContent=(page+1)+' / '+pages;
    $('Prev').disabled=!page;$('Next').disabled=page>=pages-1;
    const box=$('List');box.replaceChildren();
    for(const r of slice){
      const row=el('div','send-row'+(r.sent?' sent':''),'');
      const person=el('div','send-person','');
      const kind=channel(r);
      person.append(el('span','send-chip '+kind,titles[kind]),el('strong','',r.name),el('p','',meta(r)));
      const sameName=names.get(norm(r.name)),samePhone=phones.get(digits(r.phone))||[];
      for(const [label,set] of [['Nama',sameName],['Nomor WA',samePhone]]){
        if(set.length>1)person.append(el('p','review',label+' sama di baris '+set.filter(v=>v!==r).map(v=>v.row+(v.sent?' (sudah dibagikan)':'')).join(', ')));
      }
      const invalid=r.phone&&!digits(r.phone);
      if(invalid&&kind!=='paper'&&kind!=='other')person.append(el('p','review','Perbaiki nomor WA di Detail.'));
      if(results){
        const matches=results.get(norm(r.name))||[];
        person.append(el('p','',!matches.length?'RSVP belum cocok':matches.length!==1||sameName.length>1?'RSVP perlu dicek manual':matches[0].attendance==='yes'?'RSVP hadir · '+matches[0].guests+' orang':'RSVP tidak hadir'));
      }
      const actions=el('div','send-tools','');
      const detail=el('button','btn','Detail');
      detail.onclick=()=>openRow(r);
      if(kind==='photo'){
        detail.textContent='Foto & pesan';detail.classList.add('primary');
      }
      actions.append(detail);
      if(kind==='link'){
        const wa=el('a','btn primary','WhatsApp ↗');
        wa.target='_blank';wa.rel='noopener noreferrer';
        if(!invalid)wa.href=target(r,r.phone);
        wa.onclick=e=>invalid?openRow(r):guard(e,r);
        actions.append(wa);
      }
      const label=el('label','send-check',kind==='paper'?'Sudah diserahkan':'Sudah dikirim');
      const cb=document.createElement('input');cb.type='checkbox';cb.checked=r.sent;
      cb.onchange=()=>{r.sent=cb.checked;save();render();};
      label.prepend(cb);row.append(person,actions,label);box.append(row);
    }
  }
  function show(title,editing){
    $('Title').textContent=title;$('Note').textContent='';
    $('Detail').hidden=editing;$('Edit').hidden=!editing;
    $('Dialog').showModal();$('Dialog').scrollTop=0;
  }
  function updatePhone(){
    const phone=$('Phone').value.trim();
    const ok=!phone||digits(phone);
    $('SavePhone').disabled=!ok;
    if(channel(active)==='photo')updateDirect();
    $('PhoneNote').textContent=!ok?'Nomor belum valid. Gunakan 08… atau kode negara.':phone?'Tujuan WhatsApp +'+digits(phone):
      channel(active)==='photo'?'Isi nomor untuk membuka chat langsung atau pilih kontak sendiri di WhatsApp.':'Pilih kontak saat WhatsApp terbuka.';
    if(ok&&['photo','link'].includes(channel(active)))$('WA').href=target(active,phone);else $('WA').removeAttribute('href');
    $('Note').textContent='';
  }
  function openRow(r){
    active=r;
    const kind=channel(r),digital=kind==='link'||kind==='photo';
    $('Meta').textContent=titles[kind]+' · '+meta(r);
    $('Paper').hidden=digital;$('Digital').hidden=!digital;
    $('Paper').firstElementChild.textContent=guidance[kind];
    $('PaperState').textContent=r.sent?'Sudah dibagikan':'Belum dibagikan';
    $('Phone').value=r.phone;$('Preview').value=message(r);
    $('Open').hidden=kind!=='link';$('Open').removeAttribute('href');
    $('WA').removeAttribute('href');$('Share').hidden=true;
    $('WA').textContent=kind==='photo'?'Buka WA dengan teks ↗':'WhatsApp ↗';
    $('PreviewLabel').textContent=kind==='photo'?'2. Kirim teks undangan':'Pesan undangan';
    $('TextHelp').hidden=kind!=='photo';
    $('Copy').textContent=kind==='photo'?'Salin teks':'Salin pesan';
    $('Photos').hidden=kind!=='photo';
    if(kind==='link')$('Open').href=link(r);
    if(digital)updatePhone();
    show(r.name,false);
    if(kind==='photo')showPhotos();
  }
  $('Phone').oninput=updatePhone;
  $('WA').onclick=e=>guard(e,active);
  $('SavePhone').onclick=()=>{
    active.phone=$('Phone').value.trim();save();render();$('Meta').textContent=meta(active);
    $('Note').textContent='Nomor diperbarui.';
  };
  $('Close').onclick=()=>$('Dialog').close();
  $('Copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('Preview').value);$('Note').textContent='Pesan disalin.';}
    catch{$('Preview').focus();$('Preview').select();$('Note').textContent='Pilih Salin untuk menyalin pesan yang disorot.';}
  };
  function editFormat(){
    const k=$('Format').value;
    $('Rules').textContent=k==='template'?'Gunakan {nama} dan {link} masing-masing satu kali. Hanya untuk Digital Link.':'Tulis [Tamu Undangan] satu kali untuk memasukkan nama. Google Maps boleh dicantumkan. Format ini khusus Digital Foto Papa Dinda, tanpa link undangan.';
    $('Message').value=drafts[k];$('Note').textContent='';
  }
  $('Template').onclick=()=>{
    drafts={template:state.template,photoTemplate:state.photoTemplate};
    $('Format').value=selected==='photo'?'photoTemplate':'template';
    editFormat();show('Edit pesan',true);
  };
  $('Format').onchange=editFormat;
  $('Message').oninput=()=>{drafts[$('Format').value]=$('Message').value;};
  $('Default').onclick=()=>{
    drafts[$('Format').value]=$('Format').value==='template'?initial:photoInitial;editFormat();
  };
  $('Save').onclick=()=>{
    drafts[$('Format').value]=$('Message').value;
    if(!valid(drafts.template)||!validPhoto(drafts.photoTemplate)){
      $('Format').value=valid(drafts.template)?'photoTemplate':'template';editFormat();
      $('Note').textContent='Periksa format ini. '+$('Rules').textContent;return;
    }
    state.template=drafts.template.trim();state.photoTemplate=drafts.photoTemplate.trim();
    save();render();$('Dialog').close();
  };
  $('Import').onclick=()=>$('File').click();
  $('File').onchange=async()=>{
    const file=$('File').files[0];if(!file)return;
    $('File').value='';$('Import').disabled=true;
    try{
      if(file.size>12*1024*1024||!/\.(xlsx|json)$/i.test(file.name))throw Error('Gunakan XLSX atau JSON maksimal 12 MB.');
      const excel=/\.xlsx$/i.test(file.name);
      const next=check(excel?{rows:await readSheet(file),template:state.template,photoTemplate:state.photoTemplate}:JSON.parse(await file.text()));
      if(!next.rows.length)throw Error('Tidak ada tamu.');
      const identity=r=>JSON.stringify([r.row,norm(r.name),r.group,r.type]);
      const old=new Map(state.rows.map(r=>[identity(r),r]));
      if(excel)for(const r of next.rows){
        const prev=old.get(identity(r));
        if(prev){r.sent=prev.sent;if(!r.phone)r.phone=prev.phone;}
      }
      if(old.size&&!confirm('Ganti daftar lokal dengan '+next.rows.length+' tamu? '+(excel?'Status dipertahankan untuk baris, nama, keterangan, dan tipe yang sama.':'Status dan pesan akan mengikuti cadangan.')+' Cadangkan dulu jika diperlukan.'))return;
      state=next;results=null;warn('');save();reset();
    }catch(err){warn('Impor gagal. '+err.message);}
    finally{$('Import').disabled=false;}
  };
  $('Backup').onclick=()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
    a.download='Undangan-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  $('Clear').onclick=()=>{
    if(!confirm('Hapus data lokal, nomor tambahan, status, dan perubahan pesan? '+(seed?'Daftar awal tetap ada di file pribadi ini.':'')))return;
    try{localStorage.removeItem(key);prepared=null;files=[];urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('Gallery').replaceChildren();state=fresh();warn('');results=null;reset();}
    catch{warn('Tidak bisa menghapus penyimpanan browser.');}
  };
  $('Match').hidden=!api;
  $('Match').onclick=async()=>{
    $('Match').disabled=true;
    try {
      const rows=[];let offset=0;
      do{
        const d=await api('rsvps?offset='+offset+'&limit=200');
        rows.push(...d.items);
        if(d.nextOffset==null)break;
        if(!(d.nextOffset>offset))throw Error();
        offset=d.nextOffset;
      }while(offset<100000);
      results=index(rows,r=>norm(r.name));render();
    }catch{warn('RSVP gagal dimuat. Coba lagi atau masuk kembali.');}
    finally{$('Match').disabled=false;}
  };
  $('Find').oninput=$('Status').onchange=$('Type').onchange=$('Group').onchange=()=>{page=0;render();};
  $('Reset').onclick=reset;
  function turn(n){page+=n;render();$('Range').scrollIntoView({block:'start'});}
  $('Prev').onclick=()=>turn(-1);$('Next').onclick=()=>turn(1);
  reset();
}