
<script lang="ts">
import whdLogo from './assets/whd-logo.jpeg';

type Transaction = {
  id: number;
  date: string;
  product: string;
  type: string;
  amount: string;
  status: string;
  paymentMethod: string;
  notes: string;
};

type ModalType = 'add' | 'edit' | 'detail' | 'delete' | null;

let activePage = $state('Dashboard');
let userRole = $state('ADMIN'); // 'ADMIN' atau 'KARYAWAN' - edit/hapus hanya untuk Admin

const menus = [
  { name: 'Dashboard', icon: '▦' },
  { name: 'Transaksi', icon: '▤' },
  { name: 'Stok', icon: '⬡' },
  { name: 'Notifikasi', icon: '♧' },
  { name: 'Laporan', icon: '▥' },
  { name: 'Pengguna', icon: '♙' }
];

const stats = [
  { title: 'Pemasukan', value: 'Rp 2.750.000', change: '+12%', icon: '▣' },
  { title: 'Transaksi', value: '48', change: '+8%', icon: '▤' },
  { title: 'Persediaan', value: '3 Jenis', change: 'Perlu perhatian', icon: '⬡' },
  { title: 'Notifikasi', value: '3', change: 'Ada notifikasi baru', icon: '♧' }
];

const stock = [
  { name: 'Saldo Digital', amount: 'Rp 875.000', status: 'Normal', color: 'green', icon: '▣' },
  { name: 'Voucher / Kuota', amount: '12 Item', status: '3 segera habis', color: 'gold', icon: '▤' },
  { name: 'Barang Fisik', amount: '48 Item', status: '5 dead stock', color: 'red', icon: '⬡' }
];

const alerts = [
  { message: 'Voucher XL 5GB akan segera kedaluwarsa dalam 3 hari', time: 'Hari ini, 09:20', type: 'warning' },
  { message: 'Saldo Telkomsel tinggal Rp 50.000', time: 'Hari ini, 08:45', type: 'danger' },
  { message: 'Ada 5 barang fisik yang terdeteksi sebagai dead stock', time: 'Kemarin, 17:30', type: 'info' }
];

let transactions = $state<Transaction[]>([
  { id: 1, date: '03/12/2026', product: 'Paket Internet 10GB', type: 'Kuota', amount: 'Rp 60.000', status: 'Selesai', paymentMethod: 'Tunai', notes: '' },
  { id: 2, date: '03/12/2026', product: 'Pulsa Telkomsel 25K', type: 'Pulsa', amount: 'Rp 25.000', status: 'Selesai', paymentMethod: 'Tunai', notes: '' },
  { id: 3, date: '03/12/2026', product: 'Casing HP', type: 'Fisik', amount: 'Rp 35.000', status: 'Selesai', paymentMethod: 'QRIS', notes: '' },
  { id: 4, date: '03/12/2026', product: 'Voucher XL 5GB', type: 'Voucher', amount: 'Rp 37.000', status: 'Selesai', paymentMethod: 'Tunai', notes: '' }
]);

let nextId = $state(5);

const chartData = [
  { day: '27/11', income: 55, expense: 35 },
  { day: '28/11', income: 75, expense: 45 },
  { day: '29/11', income: 90, expense: 35 },
  { day: '30/11', income: 70, expense: 48 },
  { day: '01/12', income: 100, expense: 65 },
  { day: '02/12', income: 85, expense: 55 },
  { day: '03/12', income: 95, expense: 45 }
];

const descriptions: Record<string, string> = {
  Transaksi: 'Lihat dan kelola seluruh transaksi konter.',
  Stok: 'Kelola persediaan saldo digital, voucher, dan barang fisik.',
  Notifikasi: 'Pantau peringatan dan informasi penting.',
  Laporan: 'Pantau laporan transaksi dan arus kas.',
  Pengguna: 'Kelola akun Admin dan Karyawan.'
};

const transactionTypes = ['Semua Jenis', 'Pulsa', 'Kuota', 'Voucher', 'Fisik'] as const;

// Transaksi state
let searchQuery = $state('');
let filterType = $state<typeof transactionTypes[number]>('Semua Jenis');
let activeModal = $state<ModalType>(null);
let editingTransaction = $state<Transaction | null>(null);
let viewingTransaction = $state<Transaction | null>(null);
let deletingTransactionId = $state<number | null>(null);

// Form state for add/edit
let formDate = $state('');
let formProduct = $state('');
let formType = $state('Pulsa');
let formAmount = $state('');
let formStatus = $state('Selesai');
let formPaymentMethod = $state('Tunai');
let formNotes = $state('');

let filteredTx = $derived.by(() => {
  return transactions.filter((tx: Transaction) => {
    const matchesSearch =
      tx.product.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.amount.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter =
      filterType === 'Semua Jenis' || tx.type === filterType;

    return matchesSearch && matchesFilter;
  });
});

function openTopUpModal(): void {
  topUpProvider = 'Telkomsel';
  topUpAmount = '';
  topUpDate = new Date().toISOString().split('T')[0];
  showTopUpModal = true;
}
function saveTopUp(): void {
  if (!topUpAmount || Number(topUpAmount) <= 0) return;

  const amount = Number(topUpAmount);

  const existingProvider = digitalBalances.find(
    (item) => item.provider === topUpProvider
  );

  if (existingProvider) {
    digitalBalances = digitalBalances.map((item) => {
      if (item.provider === topUpProvider) {
        const currentBalance = Number(
          item.balance.replace(/[^\d]/g, '')
        );

        return {
          ...item,
          balance: `Rp ${(currentBalance + amount).toLocaleString('id-ID')}`
        };
      }

      return item;
    });
  } else {
    digitalBalances = [
      ...digitalBalances,
      {
        provider: topUpProvider,
        balance: `Rp ${amount.toLocaleString('id-ID')}`,
        status: 'Normal'
      }
    ];
  }

  showTopUpModal = false;
}
function openAddModal(): void {
  formDate = new Date().toISOString().split('T')[0];
  formProduct = '';
  formType = 'Pulsa';
  formAmount = '';
  formStatus = 'Selesai';
  formPaymentMethod = 'Tunai';
  formNotes = '';
  editingTransaction = null;
  activeModal = 'add';
}

function openEditModal(tx: Transaction): void {
  editingTransaction = { ...tx };
  formDate = tx.date;
  formProduct = tx.product;
  formType = tx.type;
  formAmount = tx.amount.replace('Rp ', '').replace(/\./g, '');
  formStatus = tx.status;
  formPaymentMethod = tx.paymentMethod;
  formNotes = tx.notes || '';
  activeModal = 'edit';
}

function openDetailModal(tx: Transaction): void {
  viewingTransaction = { ...tx };
  activeModal = 'detail';
}

function openDeleteModal(id: number): void {
  deletingTransactionId = id;
  activeModal = 'delete';
}

function closeModal(): void {
  activeModal = null;
  editingTransaction = null;
  viewingTransaction = null;
  deletingTransactionId = null;
}

function saveTransaction(): void {
  if (!formProduct || !formAmount || !formDate) return;

  const amountFormatted = 'Rp ' + formAmount.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  const currentEditing = editingTransaction;

if (currentEditing !== null) {
  const idx = transactions.findIndex(t => t.id === currentEditing.id);
    if (idx !== -1) {
      transactions[idx] = {
        ...currentEditing,
        date: formDate,
        product: formProduct,
        type: formType,
        amount: amountFormatted,
        status: formStatus,
        paymentMethod: formPaymentMethod,
        notes: formNotes
      };
    }
  } else {
    transactions.push({
      id: nextId++,
      date: formDate,
      product: formProduct,
      type: formType,
      amount: amountFormatted,
      status: formStatus,
      paymentMethod: formPaymentMethod,
      notes: formNotes
    });
  }
  closeModal();
}

function confirmDelete(): void {
  if (deletingTransactionId !== null) {
    transactions = transactions.filter(t => t.id !== deletingTransactionId);
  }
  closeModal();
}

function formatCurrency(val: string): string {
  return 'Rp ' + val.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

let isAdmin = $derived(userRole === 'ADMIN');
// STOK STATE
let activeStockTab = $state('Saldo Digital');
let showTopUpModal = $state(false);
let topUpProvider = $state('Telkomsel');
let topUpAmount = $state('');
let topUpDate = $state('');
let digitalBalances = $state([
  { provider: 'Telkomsel', balance: 'Rp 250.000', status: 'Normal' },
  { provider: 'XL', balance: 'Rp 275.000', status: 'Normal' },
  { provider: 'Indosat', balance: 'Rp 350.000', status: 'Normal' }
]);

let voucherStocks = $state([
  { name: 'Voucher XL 5GB', quantity: 12, expiry: '06/12/2026', status: 'Segera Kedaluwarsa' },
  { name: 'Voucher Telkomsel 10GB', quantity: 20, expiry: '15/12/2026', status: 'Normal' },
  { name: 'Voucher Indosat 8GB', quantity: 15, expiry: '20/12/2026', status: 'Normal' }
]);
let showVoucherModal = $state(false);
let voucherName = $state('');
let voucherQuantity = $state('');
let voucherExpiry = $state('');

function openVoucherModal(): void {
  voucherName = '';
  voucherQuantity = '';
  voucherExpiry = '';
  showVoucherModal = true;
}

function saveVoucherStock(): void {
  if (!voucherName || !voucherQuantity || !voucherExpiry) return;

  voucherStocks = [
    ...voucherStocks,
    {
      name: voucherName,
      quantity: Number(voucherQuantity),
      expiry: new Date(voucherExpiry).toLocaleDateString('id-ID'),
      status: 'Normal'
    }
  ];

  showVoucherModal = false;
}

const physicalStocks = [
  { name: 'Casing HP', quantity: 15, status: 'Normal' },
  { name: 'Headset Bluetooth', quantity: 8, status: 'Normal' },
  { name: 'Charger Type-C', quantity: 5, status: 'Dead Stock' }
];
</script>

<div class="app-layout">
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-logo">
        <img src={whdLogo} alt="WHD Counter Logo" />
      </div>
    </div>

    <div class="role-label">ADMIN</div>

    <nav class="navigation">
      {#each menus as menu}
        <button
          class:active={activePage === menu.name}
          class="nav-item"
          onclick={() => activePage = menu.name}
        >
          <span class="nav-icon">{menu.icon}</span>
          <span>{menu.name}</span>
          {#if menu.name === 'Notifikasi'}
            <span class="notification-count">3</span>
          {/if}
        </button>
      {/each}
    </nav>

    <div class="sidebar-bottom">
      <button class="nav-item">
        <span class="nav-icon">⚙</span>
        Pengaturan
      </button>
      <button class="nav-item">
        <span class="nav-icon">⇥</span>
        Keluar
      </button>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <div class="topbar-brand">
        <strong>ADMIN</strong>
        <span class="topbar-divider"></span>
        <div>
          <strong>WHD Counter</strong>
          <small>Kelola konter dengan lebih mudah ✦</small>
        </div>
      </div>

      <div class="topbar-right">
        <span class="date-label">▦ &nbsp; 3 Desember 2026</span>
        <div class="avatar">NL</div>
        <span class="user-name">Nada⌄</span>
      </div>
    </header>

    <section class="page-content">
      {#if activePage === 'Dashboard'}
        <div class="page-heading">
          <div>
            <h1>Dashboard</h1>
            <p>Ringkasan aktivitas konter hari ini</p>
          </div>
          <span class="today-badge">● Hari ini</span>
        </div>

        <div class="stats-grid">
          {#each stats as item, i}
            <article class="stat-card">
              <div class="stat-top">
                <span class="stat-icon icon-{i}">{item.icon}</span>
                <span class="stat-title">{item.title}</span>
              </div>
              <h2>{item.value}</h2>
              <span class="stat-change">{item.change}</span>
            </article>
          {/each}
        </div>

        <div class="middle-grid">
          <article class="panel chart-panel">
            <div class="panel-heading">
              <div>
                <h3>▥ Grafik Keuangan</h3>
                <p>Pemasukan dan pengeluaran</p>
              </div>
              <select aria-label="Periode grafik">
                <option>7 Hari</option>
                <option>30 Hari</option>
                <option>90 Hari</option>
              </select>
            </div>

            <div class="chart-legend">
              <span><i class="dot income"></i> Pemasukan</span>
              <span><i class="dot expense"></i> Pengeluaran</span>
            </div>

            <div class="bar-chart">
              {#each chartData as item}
                <div class="bar-group">
                  <div class="bars">
                    <div class="bar income-bar" style={`height:${item.income}%`}></div>
                    <div class="bar expense-bar" style={`height:${item.expense}%`}></div>
                  </div>
                  <small>{item.day}</small>
                </div>
              {/each}
            </div>
          </article>

          <article class="panel stock-panel">
            <div class="panel-heading">
              <div>
                <h3>⬡ Kondisi Stok</h3>
                <p>Status persediaan saat ini</p>
              </div>
            </div>

            {#each stock as item}
              <div class="stock-row">
                <div class="stock-icon {item.color}">{item.icon}</div>
                <div class="stock-details">
                  <strong>{item.name}</strong>
                  <small>{item.amount}</small>
                </div>
                <span class="status {item.color}">{item.status}</span>
              </div>
            {/each}
          </article>
        </div>

        <div class="bottom-grid">
          <article class="panel alert-panel">
            <div class="panel-heading">
              <h3>♧ Notifikasi Penting</h3>
              <button class="text-button" onclick={() => activePage = 'Notifikasi'}>Lihat Semua →</button>
            </div>

            {#each alerts as alert}
              <div class="alert-row">
                <span class="alert-indicator {alert.type}">!</span>
                <span class="alert-message">{alert.message}</span>
                <small>{alert.time}</small>
              </div>
            {/each}
          </article>

          <article class="panel transaction-panel">
            <div class="panel-heading">
              <h3>▤ Transaksi Terbaru</h3>
              <button class="text-button" onclick={() => activePage = 'Transaksi'}>Lihat Semua →</button>
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Jenis</th>
                    <th>Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  {#each transactions.slice(0, 3) as item}
                    <tr>
                      <td>{item.product}</td>
                      <td><span class="type-tag">{item.type}</span></td>
                      <td>{item.amount}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </article>
        </div>

      {:else if activePage === 'Transaksi'}
        <div class="page-heading">
          <div>
            <h1>Transaksi</h1>
            <p>Kelola seluruh transaksi konter</p>
          </div>
          <div class="page-actions">
            <button class="primary-button" onclick={openAddModal}>
              + Tambah Transaksi
            </button>
          </div>
        </div>

        <div class="transaction-controls">
          <div class="search-box">
            <input
              type="text"
              placeholder="Cari produk, jenis, atau nominal..."
              bind:value={searchQuery}
            />
          </div>
          <div class="filter-box">
            <select bind:value={filterType}>
              {#each transactionTypes as type}
                <option value={type}>{type}</option>
              {/each}
            </select>
          </div>
        </div>

        {#if filteredTx.length > 0}
          <div class="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Produk</th>
                  <th>Jenis</th>
                  <th>Nominal</th>
                  <th>Status</th>
                  <th>Metode Bayar</th>
                  <th class="actions-col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {#each filteredTx as tx}
                  <tr>
                    <td>{tx.date}</td>
                    <td>{tx.product}</td>
                    <td><span class="type-tag">{tx.type}</span></td>
                    <td>{tx.amount}</td>
                    <td><span class="status-badge status-{tx.status.toLowerCase()}">{tx.status}</span></td>
                    <td>{tx.paymentMethod}</td>
                    <td class="actions-col">
                      <button class="icon-button detail" onclick={() => openDetailModal(tx)} title="Detail">👁</button>
                      {#if isAdmin}
                        <button class="icon-button edit" onclick={() => openEditModal(tx)} title="Edit">✏</button>
                        <button class="icon-button delete" onclick={() => openDeleteModal(tx.id)} title="Hapus">🗑</button>
                      {/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <div class="empty-state">
            <div class="empty-icon">📭</div>
            <h3>Tidak ada transaksi ditemukan</h3>
            <p>Coba ubah kata kunci pencarian atau filter jenis transaksi.</p>
            {#if isAdmin}
              <button class="primary-button" onclick={openAddModal}>Tambah Transaksi Pertama</button>
            {/if}
          </div>
        {/if}

      
      {:else if activePage === 'Stok'}
        <div class="page-heading">
          <div>
            <h1>Stok</h1>
            <p>Kelola persediaan stok hybrid konter</p>
          </div>
          <button class="primary-button" onclick={openTopUpModal}>
            + Top Up Saldo
          </button>
        </div>

        <div class="stock-tabs">
          {#each ['Saldo Digital', 'Voucher / Kuota', 'Barang Fisik'] as tab}
            <button
              class:active={activeStockTab === tab}
              class="stock-tab"
              onclick={() => activeStockTab = tab}
            >
              {tab}
            </button>
          {/each}
        </div>

        {#if activeStockTab === 'Saldo Digital'}
          <div class="stock-summary-grid">
            <article class="panel stock-summary-card">
              <span>Total Saldo Digital</span>
              <h2>
  Rp {digitalBalances.reduce(
    (total, item) => total + Number(item.balance.replace(/[^\d]/g, '')),
    0
  ).toLocaleString('id-ID')}
</h2>
              <small>↑ 5% dibanding sebelumnya</small>
            </article>

            <article class="panel stock-summary-card">
              <span>Low Balance Alert</span>
              <h2>Rp 100.000</h2>
              <small>Batas minimum saldo</small>
            </article>

            <article class="panel stock-history-card">
              <div class="panel-heading">
                <h3>Riwayat Saldo</h3>
                <span>7 Hari</span>
              </div>
              <div class="stock-history-bars">
                {#each [45, 65, 50, 80, 60, 90, 70, 85, 55, 75] as height}
                  <div style={`height: ${height}%`}></div>
                {/each}
              </div>
            </article>
          </div>

          <article class="panel stock-table-panel">
            <div class="panel-heading">
              <div>
                <h3>Daftar Saldo Digital</h3>
                <p>Saldo tersedia berdasarkan provider</p>
              </div>
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Saldo Tersedia</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {#each digitalBalances as item}
                    <tr>
                      <td>{item.provider}</td>
                      <td>{item.balance}</td>
                      <td><span class="status-badge">{item.status}</span></td>
                      <td>
                        <button class="icon-button detail" title="Isi saldo">＋</button>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </article>

        {:else if activeStockTab === 'Voucher / Kuota'}
          <article class="panel stock-table-panel">
            <div class="panel-heading">
              <div>
                <h3>Daftar Voucher / Kuota</h3>
                <p>Pantau jumlah dan masa berlaku voucher</p>
              </div>
              <button class="primary-button" onclick={openVoucherModal}>
  + Tambah Stok
</button>
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nama Produk</th>
                    <th>Jumlah</th>
                    <th>Kedaluwarsa</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {#each voucherStocks as item}
                    <tr>
                      <td>{item.name}</td>
                      <td>{item.quantity} item</td>
                      <td>{item.expiry}</td>
                      <td>
                        <span class="status-badge">{item.status}</span>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </article>

        {:else}
          <article class="panel stock-table-panel">
            <div class="panel-heading">
              <div>
                <h3>Daftar Barang Fisik</h3>
                <p>Pantau jumlah dan pergerakan barang</p>
              </div>
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nama Barang</th>
                    <th>Stok Tersedia</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {#each physicalStocks as item}
                    <tr>
                      <td>{item.name}</td>
                      <td>{item.quantity} item</td>
                      <td>
                        <span class="status-badge">{item.status}</span>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </article>
        {/if}

      {:else}
        <div class="page-heading">
          <div>
            <h1>{activePage}</h1>
            <p>{descriptions[activePage]}</p>
          </div>
          <span class="today-badge">ADMIN</span>
        </div>

        <article class="panel coming-soon">
          <div class="coming-icon">{menus.find(m => m.name === activePage)?.icon}</div>
          <h2>Halaman {activePage}</h2>
          <p>Kerangka halaman berhasil dibuat. Selanjutnya kita akan membangun fitur dan komponennya.</p>
          <button class="primary-button" onclick={() => activePage = 'Dashboard'}>
            Kembali ke Dashboard
          </button>
        </article>
      {/if}

    </section>
  </main>

{#if showTopUpModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Top Up Saldo Digital</h3>
        <button class="modal-close" onclick={() => showTopUpModal = false}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Provider</label>
          <select bind:value={topUpProvider}>
            <option>Telkomsel</option>
            <option>XL</option>
            <option>Indosat</option>
            <option>Tri</option>
            <option>Smartfren</option>
          </select>
        </div>

        <div class="form-group">
          <label>Tanggal Top Up</label>
          <input type="date" bind:value={topUpDate} />
        </div>

        <div class="form-group">
          <label>Nominal Top Up (Rp)</label>
          <input type="number" min="1" bind:value={topUpAmount} placeholder="Contoh: 100000" />
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showTopUpModal = false}>Batal</button>
        <button
  class="primary-button"
  onclick={saveTopUp}
  disabled={!topUpAmount || Number(topUpAmount) <= 0}
>
  Simpan Top Up
</button>
      </div>
    </div>
  </div>
{/if}
{#if showVoucherModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Tambah Stok Voucher / Kuota</h3>
        <button class="modal-close" onclick={() => showVoucherModal = false}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Nama Voucher / Kuota</label>
          <input
            type="text"
            bind:value={voucherName}
            placeholder="Contoh: Voucher XL 10GB"
          />
        </div>

        <div class="form-group">
          <label>Jumlah Stok</label>
          <input
            type="number"
            min="1"
            bind:value={voucherQuantity}
            placeholder="Contoh: 20"
          />
        </div>

        <div class="form-group">
          <label>Tanggal Kedaluwarsa</label>
          <input type="date" bind:value={voucherExpiry} />
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showVoucherModal = false}>
          Batal
        </button>
        <button
          class="primary-button"
          onclick={saveVoucherStock}
          disabled={!voucherName || !voucherQuantity || Number(voucherQuantity) <= 0 || !voucherExpiry}
        >
          Simpan Stok
        </button>
      </div>
    </div>
  </div>
{/if}
<!-- Modal Overlay -->
{#if activeModal}
  <button
    type="button"
    class="modal-overlay"
    aria-label="Tutup modal"
    onclick={closeModal}
  ></button>

  <!-- Add / Edit Modal -->
  {#if activeModal === 'add' || activeModal === 'edit'}
    <div class="modal">
      <div class="modal-header">
        <h3>{editingTransaction ? 'Edit Transaksi' : 'Tambah Transaksi'}</h3>
        <button class="modal-close" onclick={closeModal}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label for="form-date">Tanggal</label>
          <input id="form-date" type="date" bind:value={formDate} />
        </div>

        <div class="form-group">
          <label for="form-product">Produk</label>
          <input id="form-product" type="text" bind:value={formProduct} placeholder="Contoh: Pulsa Telkomsel 25K" />
        </div>

        <div class="form-group">
          <label for="form-type">Jenis Transaksi</label>
          <select id="form-type" bind:value={formType}>
            {#each ['Pulsa', 'Kuota', 'Voucher', 'Fisik'] as type}
              <option value={type}>{type}</option>
            {/each}
          </select>
        </div>

        <div class="form-group">
          <label for="form-amount">Nominal (Rp)</label>
          <input id="form-amount" type="text" bind:value={formAmount} placeholder="Contoh: 25000" />
        </div>

        <div class="form-group">
          <label for="form-status">Status</label>
          <select id="form-status" bind:value={formStatus}>
            <option value="Selesai">Selesai</option>
            <option value="Pending">Pending</option>
            <option value="Gagal">Gagal</option>
          </select>
        </div>

        <div class="form-group">
          <label for="form-payment">Metode Pembayaran</label>
          <select id="form-payment" bind:value={formPaymentMethod}>
            <option value="Tunai">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Transfer">Transfer</option>
            <option value="E-Wallet">E-Wallet</option>
          </select>
        </div>

        <div class="form-group">
          <label for="form-notes">Catatan</label>
          <textarea id="form-notes" bind:value={formNotes} rows="2" placeholder="Catatan tambahan (opsional)"></textarea>
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={closeModal}>Batal</button>
        <button class="primary-button" onclick={saveTransaction}>
          {editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
        </button>
      </div>
    </div>
  {/if}

  <!-- Detail Modal -->
  {#if activeModal === 'detail'}
    <div class="modal">
      <div class="modal-header">
        <h3>Detail Transaksi</h3>
        <button class="modal-close" onclick={closeModal}>✕</button>
      </div>

      <div class="modal-body">
        {#if viewingTransaction}
          <div class="detail-row">
            <strong>ID Transaksi</strong>
            <span>#{viewingTransaction.id}</span>
          </div>
          <div class="detail-row">
            <strong>Tanggal</strong>
            <span>{viewingTransaction.date}</span>
          </div>
          <div class="detail-row">
            <strong>Produk</strong>
            <span>{viewingTransaction.product}</span>
          </div>
          <div class="detail-row">
            <strong>Jenis</strong>
            <span><span class="type-tag">{viewingTransaction.type}</span></span>
          </div>
          <div class="detail-row">
            <strong>Nominal</strong>
            <span>{viewingTransaction.amount}</span>
          </div>
          <div class="detail-row">
            <strong>Status</strong>
            <span><span class="status-badge status-{viewingTransaction.status.toLowerCase()}">{viewingTransaction.status}</span></span>
          </div>
          <div class="detail-row">
            <strong>Metode Pembayaran</strong>
            <span>{viewingTransaction.paymentMethod}</span>
          </div>
          {#if viewingTransaction.notes}
            <div class="detail-row">
              <strong>Catatan</strong>
              <span>{viewingTransaction.notes}</span>
            </div>
          {/if}
        {/if}
      </div>

      <div class="modal-footer">
        <button class="primary-button" onclick={closeModal}>Tutup</button>
      </div>
    </div>
  {/if}

  <!-- Delete Confirmation Modal -->
  {#if activeModal === 'delete'}
    <div class="modal">
      <div class="modal-header">
        <h3>Hapus Transaksi</h3>
        <button class="modal-close" onclick={closeModal}>✕</button>
      </div>

      <div class="modal-body">
        <p>Apakah Anda yakin ingin menghapus transaksi ini?</p>
        <p class="delete-warning">Tindakan ini tidak dapat diurungkan.</p>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={closeModal}>Batal</button>
        <button class="primary-button danger" onclick={confirmDelete}>Hapus</button>
      </div>
    </div>
  {/if}
{/if}
</div>
