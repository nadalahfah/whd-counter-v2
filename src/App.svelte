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
type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
};

type ModalType = 'add' | 'edit' | 'detail' | 'delete' | 'correction' | null;

let activePage = $state('Dashboard');
let userRole = $state('ADMIN'); // 'ADMIN' atau 'KARYAWAN' - edit/hapus hanya untuk Admin
let showProfileModal = $state(false);
let employeeName = $state('Karyawan WHD');
let employeeEmail = $state('karyawan@whdcounter.com');
const menus = $derived(
  userRole === 'ADMIN'
    ? [
        { name: 'Dashboard', icon: '▦' },
        { name: 'Transaksi', icon: '▤' },
        { name: 'Stok', icon: '⬡' },
        { name: 'Notifikasi', icon: '♧' },
        { name: 'Laporan', icon: '▥' },
        { name: 'Pengguna', icon: '♙' }
      ]
    : [
        { name: 'Dashboard', icon: '▦' },
        { name: 'Transaksi', icon: '▤' },
        { name: 'Stok', icon: '⬡' },
        { name: 'Notifikasi', icon: '♧' },
        { name: 'Profil', icon: '♙' }
      ]
);



const stock = [
  { name: 'Saldo Digital', amount: 'Rp 875.000', status: 'Normal', color: 'green', icon: '▣' },
  { name: 'Voucher / Kuota', amount: '12 Item', status: '3 segera habis', color: 'gold', icon: '▤' },
  { name: 'Barang Fisik', amount: '48 Item', status: '5 dead stock', color: 'red', icon: '⬡' }
];

type Notification = {
  id: number;
  message: string;
  time: string;
  type: string;
  category: string;
  read: boolean;
};

let alerts = $state<Notification[]>([
  {
    id: 1,
    message: 'Voucher XL 5GB akan segera kedaluwarsa dalam 3 hari',
    time: 'Hari ini, 09:20',
    type: 'warning',
    category: 'Expiry Alert',
    read: false
  },
  {
    id: 2,
    message: 'Saldo Telkomsel tinggal Rp 50.000',
    time: 'Hari ini, 08:45',
    type: 'danger',
    category: 'Low Balance',
    read: false
  },
  {
    id: 3,
    message: 'Ada 5 barang fisik yang terdeteksi sebagai dead stock',
    time: 'Kemarin, 17:30',
    type: 'danger',
    category: 'Dead Stock',
    read: false
  }
]);
let reportPeriod = $state('Hari Ini');
let customStartDate = $state('');
let customEndDate = $state('');
let filteredReportTransactions = $derived.by(() => {
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  return transactions.filter((item) => {
    if (item.status !== 'Selesai') return false;

    const [day, month, year] = item.date.split('/').map(Number);
    const transactionDate = new Date(year, month - 1, day);

    if (reportPeriod === 'Hari Ini') {
      return transactionDate.getTime() === startOfToday.getTime();
    }

    if (reportPeriod === 'Minggu Ini') {
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());

      return transactionDate >= startOfWeek && transactionDate <= today;
    }

    if (reportPeriod === 'Bulan Ini') {
      return (
        transactionDate.getMonth() === today.getMonth() &&
        transactionDate.getFullYear() === today.getFullYear()
      );
    }

    if (reportPeriod === 'Custom') {
      if (!customStartDate || !customEndDate) return false;

      const start = new Date(customStartDate + 'T00:00:00');
      const end = new Date(customEndDate + 'T23:59:59');

      return transactionDate >= start && transactionDate <= end;
    }

    return true;
  });
});

let totalPemasukan = $derived(
  filteredReportTransactions.reduce(
    (total, item) =>
      total + Number(item.amount.replace(/[^0-9]/g, '')),
    0
  )
);

let totalTransaksi = $derived(
  filteredReportTransactions.length
);



 
const stats = [
  { title: 'Pemasukan', value: 'Rp 2.750.000', change: '+12%', icon: '▣' },
  { title: 'Transaksi', value: '48', change: '+8%', icon: '▤' },
  { title: 'Persediaan', value: '3 Jenis', change: 'Perlu perhatian', icon: '⬡' },
  {
  title: 'Notifikasi',
  value: String(alerts.filter(alert => !alert.read).length),
  change: 'Belum dibaca',
  icon: '♧'
}
];
let activeNotificationFilter = $state('Semua');

let filteredAlerts = $derived(
  activeNotificationFilter === 'Semua'
    ? alerts
    : alerts.filter(
        (alert) => alert.category === activeNotificationFilter
      )
);
type Correction = {
  id: number;
  transactionId: number;
  reason: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
};

let corrections = $state<Correction[]>([]);
let correctionReason = $state('');
let transactions = $state<Transaction[]>([
  
  { id: 1, date: '03/12/2026', product: 'Paket Internet 10GB', type: 'Kuota', amount: 'Rp 60.000', status: 'Selesai', paymentMethod: 'Tunai', notes: '' },
  { id: 2, date: '03/12/2026', product: 'Pulsa Telkomsel 25K', type: 'Pulsa', amount: 'Rp 25.000', status: 'Selesai', paymentMethod: 'Tunai', notes: '' },
  { id: 3, date: '03/12/2026', product: 'Casing HP', type: 'Fisik', amount: 'Rp 35.000', status: 'Selesai', paymentMethod: 'QRIS', notes: '' },
  { id: 4, date: '03/12/2026', product: 'Voucher XL 5GB', type: 'Voucher', amount: 'Rp 37.000', status: 'Selesai', paymentMethod: 'Tunai', notes: '' }
]);
let users = $state<User[]>([
  {
    id: 1,
    name: 'Nada Lahfah',
    email: 'admin@whdcounter.com',
    role: 'Admin',
    status: 'Aktif'
  },
  {
    id: 2,
    name: 'Karyawan Konter',
    email: 'karyawan@whdcounter.com',
    role: 'Karyawan',
    status: 'Aktif'
  }
]);
let showUserModal = $state(false);
let editingUserId = $state<number | null>(null);

let newUser = $state({
  name: '',
  email: '',
  role: 'Karyawan',
  status: 'Aktif'
});
function editUser(user: User): void {
  editingUserId = user.id;

  newUser = {
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status
  };

  showUserModal = true;
}
function resetUserForm(): void {
  newUser = {
    name: '',
    email: '',
    role: 'Karyawan',
    status: 'Aktif'
  };

  editingUserId = null;
  showUserModal = false;
}
function deleteUser(id: number): void {
  const confirmed = confirm('Yakin ingin menghapus pengguna ini?');

  if (!confirmed) return;

  users = users.filter(user => user.id !== id);
}
function addUser(): void {
  if (!newUser.name.trim() || !newUser.email.trim()) return;

  if (editingUserId !== null) {
    users = users.map(user =>
      user.id === editingUserId
        ? { ...user, ...newUser }
        : user
    );
  } else {
    users = [
      ...users,
      {
        id: Math.max(0, ...users.map(user => user.id)) + 1,
        name: newUser.name.trim(),
        email: newUser.email.trim(),
        role: newUser.role,
        status: newUser.status
      }
    ];
  }

  newUser = {
    name: '',
    email: '',
    role: 'Karyawan',
    status: 'Aktif'
  };

  editingUserId = null;
  showUserModal = false;
}
let monthlyRevenue = $derived.by(() => {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  const totals = Array(12).fill(0);
  const currentYear = new Date().getFullYear();

  transactions
    .filter((item) => item.status === 'Selesai')
    .forEach((item) => {
      const [day, month, year] = item.date.split('/').map(Number);

      if (year === currentYear) {
        totals[month - 1] += Number(
          item.amount.replace(/[^0-9]/g, '')
        );
      }
    });

  return months.map((month, index) => ({
    month,
    total: totals[index]
  }));
});

let bestSellingProducts = $derived.by(() => {
  const productCounts: Record<string, number> = {};

  transactions
    .filter((item) => item.status === 'Selesai')
    .forEach((item) => {
      productCounts[item.product] =
        (productCounts[item.product] || 0) + 1;
    });

  return Object.entries(productCounts)
    .map(([product, total]) => ({ product, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
});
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
  topUpProvider = 'BRI';
  topUpAmount = '';
  topUpDate = new Date().toISOString().split('T')[0];
  showTopUpModal = true;
}

function saveTopUp(): void {
  if (!topUpAmount || Number(topUpAmount) <= 0 || !topUpDate) return;

  const amount = Number(topUpAmount);

  const selectedBank = digitalBalances.find(
    (item) => item.bank === topUpProvider
  );

  if (!selectedBank) return;

  const beforeBalance = selectedBank.balance;
  const afterBalance = beforeBalance + amount;

  // Perbarui saldo rekening
  digitalBalances = digitalBalances.map((item) => {
    if (item.bank === topUpProvider) {
      return {
        ...item,
        balance: afterBalance
      };
    }

    return item;
  });

  // Catat riwayat penambahan modal
  balanceHistory.push({
    id: nextBalanceHistoryId++,
    bank: topUpProvider,
    date: topUpDate,
    type: 'Masuk',
    description: 'Penambahan modal',
    amount: amount,
    beforeBalance: beforeBalance,
    afterBalance: afterBalance
  });

  showTopUpModal = false;
}
function openEditBalanceModal(id: number): void {
  const history = balanceHistory.find((item) => item.id === id);

  if (!history) return;

  editingBalanceId = id;
  editBalanceAmount = String(history.amount);
  editBalanceDate = history.date;
  showEditBalanceModal = true;
}
function saveEditBalance(): void {
  if (
    editingBalanceId === null ||
    !editBalanceAmount ||
    Number(editBalanceAmount) <= 0 ||
    !editBalanceDate
  ) return;

  const historyIndex = balanceHistory.findIndex(
    (item) => item.id === editingBalanceId
  );

  if (historyIndex === -1) return;

  const history = balanceHistory[historyIndex];
  const newAmount = Number(editBalanceAmount);
  const difference = newAmount - history.amount;

  // Koreksi saldo rekening sesuai selisih nominal
  digitalBalances = digitalBalances.map((item) => {
    if (item.bank === history.bank) {
      return {
        ...item,
        balance: item.balance + difference
      };
    }

    return item;
  });

  // Perbarui data riwayat
  balanceHistory[historyIndex] = {
    ...history,
    amount: newAmount,
    date: editBalanceDate,
    afterBalance: history.afterBalance + difference
  };

  showEditBalanceModal = false;
  editingBalanceId = null;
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
function openCorrectionModal(): void {
  correctionReason = '';
  activeModal = 'correction';
}
function saveCorrection(): void {
  if (!correctionReason.trim() || !viewingTransaction) {
    alert('Alasan koreksi wajib diisi!');
    return;
  }

  corrections.push({
    id: Date.now(),
    transactionId: viewingTransaction.id,
    reason: correctionReason,
    status: 'Menunggu'
  });

  alert('Pengajuan koreksi berhasil dikirim ke Admin!');
  closeModal();
}
function approveCorrection(id: number): void {
  corrections = corrections.map((item) =>
    item.id === id && item.status === 'Menunggu'
      ? { ...item, status: 'Disetujui' }
      : item
  );
}

function rejectCorrection(id: number): void {
  corrections = corrections.map((item) =>
    item.id === id && item.status === 'Menunggu'
      ? { ...item, status: 'Ditolak' }
      : item
  );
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
$effect(() => {
  console.log('ROLE:', userRole);
  console.log('IS ADMIN:', isAdmin);
});
// STOK STATE
let activeStockTab = $state('Saldo Digital');
let showTopUpModal = $state(false);
let topUpProvider = $state('BRI');
let topUpAmount = $state('');
let topUpDate = $state('');
let digitalBalances = $state([
  { bank: 'BRI', accountNumber: '1234567890', balance: 3000000 },
  { bank: 'BCA', accountNumber: '0987654321', balance: 3500000 },
  { bank: 'Mandiri', accountNumber: '1122334455', balance: 2000000 }
]);
let balanceHistory = $state<
  {
    id: number;
    bank: string;
    date: string;
    type: string;
    description: string;
    amount: number;
    beforeBalance: number;
    afterBalance: number;
  }[]
>([]);

let nextBalanceHistoryId = $state(1);
let showEditBalanceModal = $state(false);
let editingBalanceId = $state<number | null>(null);
let editBalanceAmount = $state('');
let editBalanceDate = $state('');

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

let physicalStocks = $state([
  { name: 'Casing HP', quantity: 15, status: 'Normal' },
  { name: 'Headset Bluetooth', quantity: 8, status: 'Normal' },
  { name: 'Charger Type-C', quantity: 5, status: 'Dead Stock' }
]);

let showPhysicalModal = $state(false);
let physicalName = $state('');
let physicalQuantity = $state('');
let editingPhysicalIndex = $state<number | null>(null);

function openPhysicalModal(): void {
  physicalName = '';
  physicalQuantity = '';
  showPhysicalModal = true;
}
function openEditPhysicalModal(index: number): void {
  const item = physicalStocks[index];

  editingPhysicalIndex = index;
  physicalName = item.name;
  physicalQuantity = String(item.quantity);
  showPhysicalModal = true;
}

function savePhysicalStock(): void {
  if (!physicalName || !physicalQuantity || Number(physicalQuantity) <= 0) return;

  const updatedItem = {
    name: physicalName,
    quantity: Number(physicalQuantity),
    status: Number(physicalQuantity) <= 5 ? 'Stok Menipis' : 'Normal'
  };

  if (editingPhysicalIndex !== null) {
    physicalStocks = physicalStocks.map((item, index) =>
      index === editingPhysicalIndex ? updatedItem : item
    );
  } else {
    physicalStocks = [...physicalStocks, updatedItem];
  }

  showPhysicalModal = false;
  editingPhysicalIndex = null;
}
function markAllNotificationsRead(): void {
  alerts = alerts.map((alert) => ({
    ...alert,
    read: true
  }));
}

function markNotificationRead(id: number): void {
  alerts = alerts.map((alert) =>
    alert.id === id
      ? { ...alert, read: true }
      : alert
  );
}
</script>

<div class="app-layout">
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-logo">
        <img src={whdLogo} alt="WHD Counter Logo" />
      </div>
    </div>

    <div class="role-label">{userRole}</div>

    <nav class="navigation">
      {#each menus as menu}
        <button
          class:active={activePage === menu.name}
          class="nav-item"
          onclick={() => activePage = menu.name}
        >
          <span class="nav-icon">{menu.icon}</span>
          <span>{menu.name}</span>
          {#if menu.name === 'Notifikasi' && alerts.filter(alert => !alert.read).length > 0}
  <span class="notification-count">
    {alerts.filter(alert => !alert.read).length}
  </span>
{/if}
        </button>
      {/each}
    </nav>

    <div class="sidebar-bottom">
      <button
  class="nav-item"
  onclick={() => activePage = 'Pengaturan'}
>
  <span class="nav-icon">⚙</span>
  Pengaturan
</button>
      <button
  class="nav-item"
  onclick={() => alert('Fitur logout akan diaktifkan setelah sistem autentikasi selesai.')}
>
  <span class="nav-icon">⇥</span>
  Keluar
</button>
    </div>
  </aside>

  <main class="main-area">
    <header class="topbar">
      <div class="topbar-brand">
        <strong>{userRole}</strong>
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
      {#if userRole === 'ADMIN'}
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
    <th>Jumlah Stok</th>
    <th>Status</th>
    <th>Aksi</th>
  </tr>
</thead>
                <tbody>
                  {#each transactions.slice(0, 3) as item}
                    <tr>
                      <td>{item.product}</td>
<td>{item.amount}</td>
<td><span class="status-badge">{item.status}</span></td>
<td>
  <button class="action-button" onclick={() => openDetailModal(item)}>Detail</button>
</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </article>
        </div>
        {:else}
    <div class="page-heading">
      <div>
        <h1>Dashboard Karyawan</h1>
        <p>Ringkasan aktivitas operasional konter</p>
      </div>
      <span class="today-badge">● Hari ini</span>
    </div>
    <div class="stats-grid">
  <article class="stat-card">
    <div class="stat-top">
      <span class="stat-title">Total Transaksi</span>
    </div>
    <h2>{transactions.length}</h2>
    <span class="stat-change">Seluruh transaksi</span>
  </article>

  <article class="stat-card">
    <div class="stat-top">
      <span class="stat-title">Transaksi Selesai</span>
    </div>
    <h2>{transactions.filter(tx => tx.status === 'Selesai').length}</h2>
    <span class="stat-change">Berhasil diproses</span>
  </article>

  <article class="stat-card">
    <div class="stat-top">
      <span class="stat-title">Transaksi Pending</span>
    </div>
    <h2>{transactions.filter(tx => tx.status === 'Pending').length}</h2>
    <span class="stat-change">Menunggu proses</span>
  </article>
</div>

<article class="panel transaction-panel">
  <div class="panel-heading">
    <h3>Transaksi Terbaru</h3>
    <button class="text-button" onclick={() => activePage = 'Transaksi'}>
      Lihat Semua →
    </button>
  </div>

  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>Produk</th>
          <th>Jenis</th>
          <th>Nominal</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {#each transactions.slice(0, 5) as tx}
          <tr>
            <td>{tx.product}</td>
            <td>{tx.type}</td>
            <td>{tx.amount}</td>
            <td>
              <span class="status-badge status-{tx.status.toLowerCase()}">
                {tx.status}
              </span>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</article>

  {/if}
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
  {#if isAdmin}
    <button class="icon-button detail" onclick={() => openDetailModal(tx)} title="Detail">👁</button>
    <button class="icon-button edit" onclick={() => openEditModal(tx)} title="Edit">✏</button>
    <button class="icon-button delete" onclick={() => openDeleteModal(tx.id)} title="Hapus">🗑</button>
  {:else}
    <button
      class="action-button"
      onclick={() => {
        viewingTransaction = { ...tx };
        openCorrectionModal();
      }}
    >
    <span>✎</span>
      Ajukan Koreksi
    </button>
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
    (total, item) => total + item.balance,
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
        <th>Nama Bank</th>
        <th>Nomor Rekening</th>
        <th>Saldo Tersedia</th>
        <th>Status</th>
        {#if isAdmin}
          <th>Aksi</th>
        {/if}
        
      </tr>
    </thead>
    <tbody>
      {#each digitalBalances as item}
        <tr>
          <td>{item.bank}</td>
          <td>{item.accountNumber}</td>
          <td>Rp {item.balance.toLocaleString('id-ID')}</td>
          <td>
            <span class="status-badge">
              {item.balance < 100000 ? 'Saldo Menipis' : 'Normal'}
            </span>
          </td>
          <td>
          {#if isAdmin}
  <div class="stock-action-buttons">
    <button
      class="stock-action-button add"
      title="Tambah modal"
      onclick={() => {
        openTopUpModal();
        topUpProvider = item.bank;
      }}
    >
      ＋
    </button>

    <button
      class="stock-action-button edit"
      title="Edit riwayat modal"
      onclick={() => {
        const latestHistory = [...balanceHistory]
          .reverse()
          .find((history) => history.bank === item.bank);

        if (latestHistory) {
          openEditBalanceModal(latestHistory.id);
        } else {
          alert('Belum ada riwayat penambahan modal untuk rekening ini.');
        }
      }}
    >
      ✎
    </button>
  </div>
  {/if}
</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
</article>
          <article class="panel stock-table-panel">
  <div class="panel-heading">
    <div>
      <h3>Riwayat Pergerakan Saldo</h3>
      <p>Catatan penambahan dan penggunaan saldo rekening</p>
    </div>
  </div>

  <div class="table-wrapper">
    <table>
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>Rekening</th>
          <th>Keterangan</th>
          <th>Saldo Sebelum</th>
          <th>Perubahan</th>
          <th>Saldo Sesudah</th>
        </tr>
      </thead>
      <tbody>
        {#each [...balanceHistory].reverse() as item}
          <tr>
            <td>{item.date}</td>
            <td>{item.bank}</td>
            <td>{item.description}</td>
            <td>Rp {item.beforeBalance.toLocaleString('id-ID')}</td>
            <td>
              <span class="status-badge status-selesai">
                + Rp {item.amount.toLocaleString('id-ID')}
              </span>
            </td>
            <td>Rp {item.afterBalance.toLocaleString('id-ID')}</td>
          </tr>
        {:else}
          <tr>
            <td colspan="6" style="text-align: center;">
              Belum ada riwayat pergerakan saldo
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
              {#if isAdmin}
              <button class="primary-button" onclick={openVoucherModal}>
                + Tambah Stok
              </button>
              {/if}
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
              {#if isAdmin}
              <button class="primary-button" onclick={openPhysicalModal}>
    + Tambah Stok
  </button>
  {/if}
            </div>

            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nama Barang</th>
                    <th>Stok Tersedia</th>
                    <th>Status</th>
                    {#if isAdmin}
                      <th>Aksi</th>
                    {/if}
                  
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
    {#if isAdmin}
      <td>
  <div class="stock-action-buttons">
    <button
      class="stock-action-button edit"
      title="Edit stok"
      onclick={() => openEditPhysicalModal(physicalStocks.indexOf(item))}
    >
      ✎
    </button>

    <button
      class="stock-action-button delete"
      title="Hapus stok"
      onclick={() => {
        physicalStocks = physicalStocks.filter(stock => stock !== item);
      }}
    >
      🗑
    </button>
  </div>
</td>
    {/if}
    
  </tr>
{/each}
                </tbody>
              </table>
            </div>
          </article>
        {/if}
        {:else if activePage === 'Notifikasi'}
  <div class="page-heading">
    <div>
      <h1>Notifikasi</h1>
      <p>Peringatan dan informasi penting</p>
    </div>

    <button
      class="primary-button"
      onclick={markAllNotificationsRead}
    >
      Tandai Semua Dibaca
    </button>
  </div>
{#if isAdmin}
  <div class="panel">
    <h3>Pengajuan Koreksi Transaksi</h3>
    {#each corrections as correction}
      <div class="notification-card">
        <div class="notification-content">
          <strong>Transaksi #{correction.transactionId}</strong>
<p>{correction.reason}</p>
<small>Status: {correction.status}</small>

{#if correction.status === 'Menunggu'}
  <div class="correction-actions">
    <button
      class="primary-button"
      onclick={() => approveCorrection(correction.id)}
    >
      Setujui
    </button>

    <button
      class="secondary-button"
      onclick={() => rejectCorrection(correction.id)}
    >
      Tolak
    </button>
  </div>
{/if}
        </div>
      </div>
    {:else}
      <p>Belum ada pengajuan koreksi dari Karyawan.</p>
    {/each}
  </div>
{/if}
  <div class="notification-tabs">
    {#each ['Semua', 'Low Balance', 'Expiry Alert', 'Dead Stock'] as tab}
      <button
        class:active={activeNotificationFilter === tab}
        onclick={() => activeNotificationFilter = tab}
      >
        {tab}
      </button>
    {/each}
  </div>

  <div class="notification-list">
    {#each filteredAlerts as alert}
      <article class:unread={!alert.read} class="notification-card">
        <div class="notification-content">
          <span class="notification-type">{alert.category}</span>
          <p>{alert.message}</p>
          <small>{alert.time}</small>
        </div>

        <button
          class="text-button"
          onclick={() => markNotificationRead(alert.id)}
          disabled={alert.read}
        >
          {alert.read ? 'Sudah Dibaca' : 'Tandai Dibaca'}
        </button>
      </article>
    {:else}
      <article class="panel">
        Belum ada notifikasi dalam kategori ini.
      </article>
    {/each}
  </div>
        {:else if activePage === 'Profil'}
        <div class="page-heading">
          <div>
            <h1>Profil Karyawan</h1>
            <p>Informasi akun dan identitas karyawan</p>
          </div>
        </div>

        <div class="panel profile-panel">
          <div class="profile-header">
  <div class="profile-avatar">
    {employeeName.charAt(0).toUpperCase()}
  </div>

  <div class="profile-info">
    <h2>{employeeName}</h2>
    <p>{employeeEmail}</p>
    <span class="status-badge">Aktif</span>
  </div>

  <div class="profile-actions">
    <button class="primary-button" onclick={() => showProfileModal = true}>
      ✏ Edit Profil
    </button>

    <button
      class="secondary-button"
      onclick={() => alert('Fitur ganti password akan tersedia setelah autentikasi backend terhubung.')}
    >
      🔒 Ganti Password
    </button>
  </div>
</div>

          <div class="profile-details">
            <div>
              <label>Nama Lengkap</label>
              <p>{employeeName}</p>
            </div>
            <div>
  <label>ID Karyawan</label>
  <p>EMP-001</p>
</div>
<div>
  <label>Tanggal Bergabung</label>
  <p>01 Desember 2026</p>
</div>
            <div>
              <label>Email</label>
              <p>{employeeEmail}</p>
            </div>
            <div>
              <label>Jabatan</label>
              <p>Karyawan</p>
            </div>
            <div>
              <label>Status Akun</label>
              <p>Aktif</p>
            </div>
          </div>
        </div>
      {:else if activePage === 'Laporan'}
  <div class="page-heading">
    <div>
      <h1>Laporan</h1>
      <p>Ringkasan dan analisis aktivitas operasional konter</p>
    </div>
    <span class="today-badge">ADMIN</span>
  </div>
<div class="report-filter">
  <label>Periode Laporan</label>
  <select bind:value={reportPeriod}>
    <option value="Hari Ini">Hari Ini</option>
    <option value="Minggu Ini">Minggu Ini</option>
    <option value="Bulan Ini">Bulan Ini</option>
    <option value="Custom">Pilih Tanggal</option>
  </select>
</div>

{#if reportPeriod === 'Custom'}
  <div class="report-custom-date">
    <div>
      <label>Dari Tanggal</label>
      <input type="date" bind:value={customStartDate} />
    </div>
    <div>
      <label>Sampai Tanggal</label>
      <input type="date" bind:value={customEndDate} />
    </div>
  </div>
{/if}

<div class="report-summary">
  <div class="report-card">
    <span>Total Pemasukan</span>
    <h2>Rp {totalPemasukan.toLocaleString('id-ID')}</h2>
    <p>Dari transaksi yang selesai</p>
  </div>

  <div class="report-card">
    <span>Total Transaksi</span>
    <h2>{totalTransaksi}</h2>
    <p>Transaksi berhasil</p>
  </div>
</div>
<div class="panel report-chart-panel">
  <h3>Grafik Pemasukan Bulanan</h3>
  <div class="monthly-chart">
    {#each monthlyRevenue as item}
      <div class="chart-column">
        <span class="chart-value">
          {item.total > 0
            ? 'Rp ' + item.total.toLocaleString('id-ID')
            : '-'}
        </span>

        <div class="chart-bar-wrapper">
          <div
            class="chart-bar"
            style={`height: ${item.total > 0
              ? Math.max(
                  (item.total / Math.max(...monthlyRevenue.map((m) => m.total))) * 100,
                  4
                )
              : 0}%`}
          ></div>
        </div>

        <span class="chart-month">{item.month}</span>
      </div>
    {/each}
  </div>
</div>
<div class="panel best-selling-panel">
  <h3>Produk Terlaris</h3>

  {#if bestSellingProducts.length > 0}
    <div class="best-selling-list">
      {#each bestSellingProducts as item, index}
        <div class="best-selling-item">
          <div class="best-selling-info">
            <span class="best-selling-rank">{index + 1}</span>
            <span>{item.product}</span>
          </div>
          <strong>{item.total} Transaksi</strong>
        </div>
      {/each}
    </div>
  {:else}
    <p class="empty-report">Belum ada transaksi berhasil.</p>
  {/if}
</div>
<div class="panel report-table-panel">
  <h3>Riwayat Transaksi</h3>

  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Produk</th>
        <th>Kategori</th>
        <th>Nominal</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      {#each filteredReportTransactions as item}
        <tr>
          <td>{item.date}</td>
          <td>{item.product}</td>
          <td>{item.type}</td>
          <td>{item.amount}</td>
          <td>{item.status}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

{:else if activePage === 'Pengguna'}
  <div class="page-heading">
    <div>
      <h1>Manajemen Pengguna</h1>
      <p>Kelola akun admin dan karyawan konter</p>
    </div>
    <span class="today-badge">ADMIN</span>
  </div>

  <div class="report-summary">
    <div class="report-card">
      <span>Total Pengguna</span>
      <h2>{users.length}</h2>
      <p>Akun terdaftar</p>
    </div>

    <div class="report-card">
      <span>Pengguna Aktif</span>
      <h2>{users.filter(user => user.status === 'Aktif').length}</h2>
      <p>Akun yang aktif</p>
    </div>
  </div>

  <div class="panel report-table-panel user-table-panel">
    <div class="panel-heading-row">
  <h3>Daftar Pengguna</h3>
  <button
  class="primary-button"
  onclick={() => {
    resetUserForm();
    showUserModal = true;
  }}
>
  + Tambah Pengguna
</button>
</div>

    <table>
      <thead>
        <tr>
          <th>Nama</th>
          <th>Email</th>
          <th>Role</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {#each users as user}
          <tr>
            <td>{user.name}</td>
            <td>{user.email}</td>
            <td>{user.role}</td>
            <td>
  <span class:status-active={user.status === 'Aktif'} class:status-inactive={user.status === 'Nonaktif'}>
    {user.status}
  </span>
</td>
<td>
{#if isAdmin}
  <div class="stock-action-buttons">
    <button
      class="stock-action-button"
      title="Edit Pengguna"
      onclick={() => editUser(user)}
    >✎</button>
    <button
      class="stock-action-button"
      title="Hapus Pengguna"
      onclick={() => deleteUser(user.id)}
    >🗑</button>
  </div>
{/if}
  
</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {:else if activePage === 'Pengaturan'}
  <div class="page-settings">
    <div class="page-heading">
      <div>
        <h1>Pengaturan</h1>
        <p>Kelola informasi dan preferensi aplikasi WHD Counter</p>
      </div>
      <span class="today-badge">ADMIN</span>
    </div>

    <div class="panel">
      <h3>Informasi Akun</h3>

      <div class="form-group">
        <label>Nama Pengguna</label>
        <input type="text" value="Nada Lahfah" disabled />
      </div>

      <div class="form-group">
        <label>Email</label>
        <input type="email" value="admin@whdcounter.com" disabled />
      </div>

      <div class="form-group">
        <label>Role</label>
        <input type="text" value="Administrator" disabled />
      </div>
    </div>

    <div class="panel" style="margin-top: 24px;">
      <h3>Preferensi Aplikasi</h3>

      <div class="form-group">
        <label>Nama Aplikasi</label>
        <input type="text" value="WHD Counter" disabled />
      </div>

      <div class="form-group">
        <label>Deskripsi</label>
        <input
          type="text"
          value="Sistem Manajemen Operasional Konter"
          disabled
        />
      </div>
    </div>
  </div>
      {/if}
{#if showUserModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>{editingUserId !== null ? 'Edit Pengguna' : 'Tambah Pengguna'}</h3>
        <button
          class="modal-close"
          onclick={resetUserForm}
        >✕</button>
      </div>

      <div class="form-group">
        <label>Nama Lengkap</label>
        <input
          type="text"
          placeholder="Masukkan nama lengkap"
          bind:value={newUser.name}
        />
      </div>

      <div class="form-group">
        <label>Email</label>
        <input
          type="email"
          placeholder="Masukkan email"
          bind:value={newUser.email}
        />
      </div>

      <div class="form-group">
        <label>Role</label>
        <select bind:value={newUser.role}>
          <option value="Karyawan">Karyawan</option>
          <option value="Admin">Admin</option>
        </select>
      </div>
<div class="form-group">
  <label>Status</label>
  <select bind:value={newUser.status}>
    <option value="Aktif">Aktif</option>
    <option value="Nonaktif">Nonaktif</option>
  </select>
</div>
      <div class="form-actions">
        <button
          class="secondary-button"
          onclick={resetUserForm}
        >Batal</button>

        <button class="primary-button" onclick={addUser}>
          {editingUserId !== null ? 'Simpan Perubahan' : 'Simpan Pengguna'}
        </button>
      </div>
    </div>
  </div>
{/if}
    </section>
  </main>

{#if showTopUpModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Tambah Modal Rekening</h3>
        <button class="modal-close" onclick={() => showTopUpModal = false}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
<label>Rekening Bank</label>
<select bind:value={topUpProvider}>
  <option value="BRI">BRI</option>
  <option value="BCA">BCA</option>
  <option value="Mandiri">Mandiri</option>
</select>
        </div>

        <div class="form-group">
          <label>Tanggal Penambahan Modal</label>
          <input type="date" bind:value={topUpDate} />
        </div>

        <div class="form-group">
          <label>Nominal Modal (Rp)</label>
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
  Simpan Modal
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
{#if showEditBalanceModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Edit Riwayat Penambahan Modal</h3>
        <button
          class="modal-close"
          onclick={() => showEditBalanceModal = false}
        >
          ✕
        </button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Tanggal Penambahan Modal</label>
          <input type="date" bind:value={editBalanceDate} />
        </div>

        <div class="form-group">
          <label>Nominal Modal (Rp)</label>
          <input
            type="number"
            min="1"
            bind:value={editBalanceAmount}
            placeholder="Masukkan nominal modal"
          />
        </div>
      </div>

      <div class="modal-footer">
        <button
          class="secondary-button"
          onclick={() => showEditBalanceModal = false}
        >
          Batal
        </button>
        <button
          class="primary-button"
          onclick={saveEditBalance}
          disabled={!editBalanceAmount || Number(editBalanceAmount) <= 0 || !editBalanceDate}
        >
          Simpan Perubahan
        </button>
      </div>
    </div>
  </div>
{/if}
{#if showPhysicalModal}
  <div class="modal-overlay">
    <div class="modal">
      <div class="modal-header">
        <h3>Tambah Stok Barang Fisik</h3>
        <button class="modal-close" onclick={() => showPhysicalModal = false}>✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Nama Barang</label>
          <input
            type="text"
            bind:value={physicalName}
            placeholder="Contoh: Casing HP"
          />
        </div>

        <div class="form-group">
          <label>Jumlah Stok</label>
          <input
            type="number"
            min="1"
            bind:value={physicalQuantity}
            placeholder="Contoh: 15"
          />
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showPhysicalModal = false}>
          Batal
        </button>
        <button
          class="primary-button"
          onclick={savePhysicalStock}
          disabled={!physicalName || !physicalQuantity || Number(physicalQuantity) <= 0}
        >
          Simpan Stok
        </button>
      </div>
    </div>
  </div>
{/if}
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
  <button class="secondary-button" onclick={closeModal}>
    Tutup
  </button>
</div>
    </div>
  {/if}
{#if activeModal === 'correction'}
  <div class="modal">
    <div class="modal-header">
      <h3>Ajukan Koreksi Transaksi</h3>
      <button class="modal-close" onclick={closeModal}>✕</button>
    </div>

    <div class="modal-body">
      <p>Transaksi ID: #{viewingTransaction?.id}</p>

      <label>Alasan Koreksi</label>
      <textarea
        bind:value={correctionReason}
        placeholder="Jelaskan kesalahan pada transaksi ini..."
        rows="4"
      ></textarea>
    </div>

    <div class="modal-footer">
      <button class="secondary-button" onclick={closeModal}>
        Batal
      </button>
      <button class="primary-button" onclick={saveCorrection}>
        Kirim Pengajuan
      </button>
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

  <!-- Edit Profile Modal -->
  {#if showProfileModal}
    <div class="modal">
      <div class="modal-header">
        <h3>Edit Profil</h3>
        <button class="modal-close" onclick={() => showProfileModal = false}>
          ✕
        </button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label>Nama Lengkap</label>
          <input bind:value={employeeName} placeholder="Masukkan nama lengkap" />
        </div>

        <div class="form-group">
          <label>Email</label>
          <input type="email" bind:value={employeeEmail} placeholder="Masukkan email" />
        </div>
      </div>

      <div class="modal-footer">
        <button class="secondary-button" onclick={() => showProfileModal = false}>
          Batal
        </button>
        <button
  class="primary-button"
  onclick={() => {
    if (!employeeName.trim() || !employeeEmail.trim()) {
      alert('Nama dan email tidak boleh kosong!');
      return;
    }
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employeeEmail)) {
  alert('Format email tidak valid!');
  return;
}
    showProfileModal = false;
    alert('Profil berhasil diperbarui!');
  }}
>
  Simpan Perubahan
</button>
      </div>
    </div>
  
{/if}
</div>

