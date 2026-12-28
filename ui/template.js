// Markup bersama untuk mode biasa, demo, dan admin (dialog saja).
export const profileMarkup = ([a, b]) => `
    <h1 class="hand big">Siapa kamu?</h1>
    <div class="pick">
      <button class="pick-card adit" type="button" data-profile="${a}"><span class="hand huge">${a}</span></button>
      <button class="pick-card jara" type="button" data-profile="${b}"><span class="hand huge">${b}</span></button>
    </div>
    <p class="muted small">Pilihanmu diingat di HP ini. Bisa ganti kapan saja.</p>
    <button id="logout2" class="link small" type="button">Keluar</button>
`;

export const appMarkup = ([a, b]) => `
    <div class="rings" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="paper">
      <div class="topbar">
        <span id="today-label" class="muted small"></span>
        <span><button id="switch" class="link small" type="button">Ganti profil</button> <button id="logout" class="link small" type="button">Keluar</button></span>
      </div>
      <h1 id="greet" class="hand big"></h1>
      <div class="tabs maintabs" role="group" aria-label="Bagian">
        <button class="tab" data-pane="jadwal" type="button">Jadwal</button>
        <button class="tab" data-pane="notes" type="button">Notulen</button>
      </div>
      <div id="pane-jadwal">
      <p id="summary" class="summary"></p>
      <div class="notifbar">
        <button id="notif" class="link small" type="button">Nyalakan pengingat</button>
        <button id="notif-test" class="link small" type="button" hidden>Tes notifikasi</button>
        <span id="notif-note" class="small muted" aria-live="polite"></span>
      </div>

      <p class="small muted lbl">Lihat jadwal</p>
      <div class="tabs" id="filters" role="group" aria-label="Lihat jadwal">
        <button class="tab" data-filter="${a}" type="button">${a}</button>
        <button class="tab" data-filter="${b}" type="button">${b}</button>
        <button class="tab" data-filter="Keduanya" type="button">Keduanya</button>
      </div>

      <div class="notes">
        <div class="note yellow"><div class="small">DEADLINE TERDEKAT</div><div id="dl-big" class="hand huge">-</div><div id="dl-sub" class="small"></div></div>
        <div class="note green"><div class="small">MINGGU INI</div><div id="wk-big" class="hand huge">0/0</div><div class="bar"><i id="wk-bar"></i></div></div>
      </div>

      <div class="viewbar">
        <div class="tabs" role="tablist" aria-label="Tampilan">
          <button class="tab" data-view="month" type="button">Bulan</button>
          <button class="tab" data-view="week" type="button">Minggu</button>
          <button class="tab" data-view="agenda" type="button">Agenda</button>
        </div>
        <div class="nav">
          <button id="prev" class="icon" type="button" aria-label="Sebelumnya">&lsaquo;</button>
          <button id="now" class="link small" type="button">Hari ini</button>
          <button id="next" class="icon" type="button" aria-label="Berikutnya">&rsaquo;</button>
        </div>
      </div>
      <h2 id="range" class="hand mid"></h2>
      <div id="view"></div>

      <div class="legend small">
        <span><i class="dot" style="background:#378ADD"></i>Kuliah</span>
        <span><i class="dot" style="background:#7F77DD"></i>BEM</span>
        <span><i class="dot" style="background:#1D9E75"></i>Kerja web</span>
        <span><i class="dot" style="background:#D85A30"></i>Pribadi</span>
        <span><b class="hl y">padat</b> <b class="hl r">numpuk</b></span>
        <span><i class="ow mini" style="background:#8FD3F4">${a[0]}</i> ${a} <i class="ow mini" style="background:#F4B6CF">${b[0]}</i> ${b}</span>
      </div>

      <div id="daylist-wrap">
        <h2 id="day-title" class="hand mid"></h2>
        <div id="daylist"></div>
      </div>

      <form id="compose" class="compose">
        <label for="sentence" class="small muted">Tulis kegiatan seperti biasa, lalu cek hasilnya sebelum disimpan.</label>
        <div class="compose-row">
          <input id="sentence" type="text" placeholder="rapat BEM besok jam 19.00 di sekre" autocomplete="off">
          <button class="btn dark" type="submit" aria-label="Tambah kegiatan">+</button>
        </div>
        <div class="compose-foot">
          <span id="compose-note" class="small muted" aria-live="polite"></span>
          <button id="manual" class="link small" type="button">Isi manual</button>
        </div>
      </form>
      </div>

      <div id="pane-notes" hidden>
        <div class="compose-row">
          <input id="n-search" type="search" placeholder="Cari catatan..." autocomplete="off" aria-label="Cari catatan">
          <button id="n-new" class="btn dark" type="button" style="width:auto;padding:0 14px;font-size:14px">+ Baru</button>
        </div>
        <div id="n-list"></div>
        <form id="n-ask" class="compose">
          <label for="n-q" class="small muted">Ada yang mau ditanyakan? AI menjawab dari catatan di atas.</label>
          <div class="compose-row">
            <input id="n-q" type="text" placeholder="pemateri acara ini siapa ya?" autocomplete="off" maxlength="300">
            <button class="btn dark" type="submit" style="width:auto;padding:0 14px;font-size:14px">Tanya</button>
          </div>
          <div id="n-ans" class="n-ans" aria-live="polite" hidden></div>
        </form>
      </div>
    </div>
`;

export const dialogsMarkup = `<dialog id="dlg">
  <form id="ev-form" method="dialog">
    <h2 id="dlg-title" class="hand mid">Kegiatan</h2>
    <div id="f-owner-wrap" hidden><label for="f-owner">Pemilik</label><select id="f-owner"></select></div>
    <label for="f-title">Kegiatan</label>
    <input id="f-title" required maxlength="120">
    <div class="two">
      <div><label for="f-date">Tanggal</label><input id="f-date" type="date" required></div>
      <div><label for="f-time">Jam</label><input id="f-time" type="time"></div>
    </div>
    <label for="f-loc">Lokasi</label>
    <input id="f-loc" maxlength="120">
    <label for="f-cat">Kategori</label>
    <select id="f-cat"></select>
    <label class="check"><input id="f-dl" type="checkbox"> Ini deadline</label>
    <div class="actions">
      <button id="f-del" class="link danger" type="button" hidden>Hapus</button>
      <span class="grow"></span>
      <button id="f-cancel" class="btn" type="button">Batal</button>
      <button class="btn dark" type="submit" id="f-save">Simpan</button>
    </div>
  </form>
</dialog>

<dialog id="ndlg">
  <form id="n-form" method="dialog">
    <h2 id="ndlg-title" class="hand mid">Catatan</h2>
    <div id="n-owner-wrap" hidden><label for="n-owner">Pemilik</label><select id="n-owner"></select></div>
    <label for="n-title">Judul</label>
    <input id="n-title" required maxlength="120" placeholder="Rapat BEM">
    <div class="two">
      <div><label for="n-date">Tanggal</label><input id="n-date" type="date" required></div>
      <div><label for="n-cat">Kategori</label><select id="n-cat"></select></div>
    </div>
    <label for="n-text">Isi catatan</label>
    <textarea id="n-text" rows="9" required maxlength="8000" placeholder="Pemateri: A&#10;Dana konsumsi disetujui..."></textarea>
    <div class="actions">
      <button id="n-del" class="link danger" type="button" hidden>Hapus</button>
      <span class="grow"></span>
      <button id="n-cancel" class="btn" type="button">Batal</button>
      <button class="btn dark" type="submit">Simpan</button>
    </div>
  </form>
</dialog>
`;
