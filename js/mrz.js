/* ════════════════════════════════════════════════════════
   MRZ.JS — Lectura del reverso de la cédula (20-12-2026)
   Las cédulas chilenas (y la de extranjería) traen al reverso 3 líneas
   de 30 caracteres tipo "IDCHL...<<<" (zona MRZ, norma ICAO TD1):
     Línea 1: tipo · país · N° de documento · datos opcionales (RUN)
     Línea 2: nacimiento AAMMDD · sexo · vencimiento AAMMDD · nacionalidad
     Línea 3: APELLIDO1<APELLIDO2<<NOMBRE1<NOMBRE2
   leerMRZ(texto) recibe el texto que entrega el OCR y devuelve lo que
   pudo leer con seguridad (el RUN solo si su dígito verificador cuadra).
   No guarda la foto: solo se usa para completar campos.
   ════════════════════════════════════════════════════════ */
(function(global){
  const NAC_MRZ = { CHL:'Chileno', HTI:'Haitiano', COL:'Colombiano', VEN:'Venezolano', PER:'Peruano',
                    BOL:'Boliviano', ARG:'Argentino', PRY:'Paraguayo', ECU:'Ecuatoriano' };

  function dvRut(cuerpo){
    let s = 0, m = 2;
    for(const c of String(cuerpo).split('').reverse()){ s += Number(c) * m; m = m === 7 ? 2 : m + 1; }
    const r = 11 - (s % 11);
    return r === 11 ? '0' : r === 10 ? 'K' : String(r);
  }
  function fmtRut(cuerpo, dv){ return String(Number(cuerpo)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + dv; }

  // En posiciones numéricas el OCR suele confundir letras con números
  const aNum = s => s.replace(/[OQD]/g,'0').replace(/[IL]/g,'1').replace(/Z/g,'2').replace(/S/g,'5').replace(/B/g,'8').replace(/G/g,'6');

  function fechaMRZ(aammdd, esNacimiento){
    const t = aNum(aammdd);
    if(!/^\d{6}$/.test(t)) return null;
    const aa = +t.slice(0,2), mm = +t.slice(2,4), dd = +t.slice(4,6);
    if(mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
    const hoyAA = new Date().getFullYear() % 100;
    // Nacimiento: si el año de 2 dígitos es mayor que el actual, es 19xx.
    // Vencimiento: siempre 20xx.
    const anio = esNacimiento ? (aa > hoyAA ? 1900 + aa : 2000 + aa) : 2000 + aa;
    return `${anio}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;
  }

  function nombrePropio(s){
    return s.toLowerCase().split(' ').filter(Boolean)
      .map(w => ['de','del','la','las','los','y'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  function leerMRZ(texto){
    const lineas = String(texto || '').toUpperCase()
      .split(/\r?\n/)
      .map(l => l.replace(/\s+/g, '').replace(/[«‹]/g, '<').replace(/[^A-Z0-9<]/g, ''))
      .filter(l => l.length >= 20 && (l.match(/</g) || []).length >= 2);
    if(!lineas.length) return null;

    const res = { campos: 0 };
    // Línea 1: empieza con I + (D|N|<) + CHL
    const l1 = lineas.find(l => /^I[A-Z<]CHL/.test(l)) || lineas.find(l => /^I[A-Z<][A-Z<]{3}/.test(l));
    // Línea 2: empieza con 6 dígitos (nacimiento) y tiene M/F en la posición 7
    const l2 = lineas.find(l => /^[0-9OQDILZSBG]{6}[0-9OIL][MF<]/.test(l));
    // Línea 3: letras y separadores, con "<<" entre apellidos y nombres
    const l3 = lineas.find(l => l !== l1 && l !== l2 && /^[A-Z]+<[A-Z<]*<<[A-Z]/.test(l));

    // RUN: se busca "12345678<9" (o sin "<") y se acepta solo si el DV cuadra.
    const fuentes = [l1 ? l1.slice(14) : '', ...lineas];
    for(const f of fuentes){
      const cand = [...aNum(f.replace(/K/g,'§')).replace(/§/g,'K').matchAll(/(\d{7,8})<?([0-9K])(?![0-9])/g)];
      const ok = cand.find(m => dvRut(m[1]) === m[2] && Number(m[1]) >= 1000000);
      if(ok){ res.rut = fmtRut(ok[1], ok[2]); res.campos++; break; }
    }

    if(l2){
      const nac = fechaMRZ(l2.slice(0,6), true);
      if(nac){ res.fecha_nacimiento = nac; res.campos++; }
      const sx = l2.charAt(7);
      if(sx === 'M' || sx === 'F'){ res.sexo = sx === 'F' ? 'Mujer' : 'Hombre'; res.campos++; }
      const venc = fechaMRZ(l2.slice(8,14), false);
      if(venc) res.fecha_vencimiento_cedula = venc;
      const pais = l2.slice(15,18).replace(/0/g,'O');
      if(/^[A-Z]{3}$/.test(pais)){
        res.pais_mrz = pais;
        res.nacionalidad = NAC_MRZ[pais] || null;
        if(res.nacionalidad) res.campos++;
      }
    }

    if(l3){
      const [ap, no] = l3.split('<<');
      const apellidos = (ap || '').split('<').filter(Boolean);
      const nombres   = (no || '').split('<').filter(Boolean).join(' ');
      if(apellidos.length){ res.apellido_paterno = nombrePropio(apellidos[0]); res.campos++; }
      if(apellidos.length > 1) res.apellido_materno = nombrePropio(apellidos.slice(1).join(' '));
      if(nombres){ res.nombres = nombrePropio(nombres); res.campos++; }
    }
    return res.campos ? res : null;
  }

  global.leerMRZ = leerMRZ;
  global.dvRutMRZ = dvRut;
})(typeof window !== 'undefined' ? window : globalThis);
