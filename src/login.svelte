
<script lang="ts">
  import whdLogo from './assets/whd-logo.jpeg';

  type LoginResult = {
    id: string;
    name: string;
    email: string;
    role: 'ADMIN' | 'KARYAWAN';
  };

  let email = $state('');
  let password = $state('');
  let loading = $state(false);
  let errorMessage = $state('');

  let { onLogin }: {
    onLogin: (user: LoginResult, token: string) => void;
  } = $props();

  async function handleLogin(event: SubmitEvent) {
    event.preventDefault();
    errorMessage = '';

    if (!email.trim() || !password) {
      errorMessage = 'Email dan password wajib diisi.';
      return;
    }

    loading = true;

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim(),
          password
        })
      });

      const result = await response.json();

      if (!response.ok || result.status !== 'success') {
        errorMessage = result.message || 'Login gagal. Periksa akun lo.';
        return;
      }

      onLogin(result.user, result.session.access_token);
    } catch {
      errorMessage = 'Tidak dapat terhubung ke server. Pastikan backend berjalan.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head>
  <title>Login | WHD Counter V2</title>
</svelte:head>

<div class="login-page">
  <div class="login-card">
    <div class="brand">
      <img src={whdLogo} alt="WHD Counter Logo" />
      <h1>WHD Counter</h1>
      <p>Management System</p>
    </div>

    <div class="welcome">
      <h2>Selamat Datang!</h2>
      <p>Silakan masuk untuk melanjutkan ke dashboard.</p>
    </div>

    <form onsubmit={handleLogin}>
      <label for="email">Email</label>
      <input
        id="email"
        type="email"
        placeholder="Masukkan email"
        bind:value={email}
        autocomplete="username"
        required
      />

      <label for="password">Password</label>
      <input
        id="password"
        type="password"
        placeholder="Masukkan password"
        bind:value={password}
        autocomplete="current-password"
        required
      />

      {#if errorMessage}
        <p class="error-message">{errorMessage}</p>
      {/if}

      <button type="submit" disabled={loading}>
        {loading ? 'Sedang masuk...' : 'Masuk'}
      </button>
    </form>

    <p class="footer">WHD Counter V2 · Sistem Pengelolaan Usaha</p>
  </div>
</div>

<style>
  :global(*) {
    box-sizing: border-box;
  }

  .login-page {
    min-height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 24px;
    background: #f5f0e8;
    font-family: Arial, sans-serif;
  }

  .login-card {
    width: 100%;
    max-width: 420px;
    padding: 38px;
    background: #fffdf9;
    border: 1px solid #e8dfd2;
    border-radius: 18px;
    box-shadow: 0 12px 35px rgba(70, 55, 38, 0.08);
  }

  .brand {
    text-align: center;
    margin-bottom: 32px;
  }

  .brand img {
    width: 76px;
    height: 76px;
    object-fit: contain;
    border-radius: 12px;
  }

  .brand h1 {
    margin: 12px 0 4px;
    color: #44372c;
    font-size: 25px;
  }

  .brand p,
  .welcome p {
    color: #918477;
    font-size: 13px;
  }

  .welcome {
    margin-bottom: 24px;
  }

  .welcome h2 {
    margin-bottom: 7px;
    color: #44372c;
    font-size: 21px;
  }

  .welcome p {
    line-height: 1.5;
  }

  form {
    display: flex;
    flex-direction: column;
  }

  label {
    margin: 0 0 8px;
    color: #514438;
    font-size: 13px;
    font-weight: 600;
  }

  input {
    width: 100%;
    padding: 13px 14px;
    margin-bottom: 19px;
    border: 1px solid #ded4c7;
    border-radius: 9px;
    outline: none;
    background: #fff;
    color: #44372c;
    font-size: 14px;
  }

  input:focus {
    border-color: #a58b70;
  }

  button {
    padding: 14px;
    border: none;
    border-radius: 9px;
    background: #6d5541;
    color: white;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }

  button:hover {
    background: #584331;
  }

  button:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }

  .error-message {
    margin: 0 0 16px;
    color: #b42318;
    font-size: 13px;
  }

  .footer {
    margin-top: 27px;
    color: #a09589;
    font-size: 11px;
    text-align: center;
  }

  @media (max-width: 480px) {
    .login-card {
      padding: 28px 22px;
    }
  }
</style>
