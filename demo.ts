import WDK from '@tetherto/wdk'
import WalletManagerEvm from '@tetherto/wdk-wallet-evm'
import WalletManagerBtc from '@tetherto/wdk-wallet-btc'
import { split, combine } from 'shamir-secret-sharing'

type BtcWalletManagerCompat = Omit<Parameters<WDK['registerWallet']>[1], never> &
  (new (
    seed: string | Uint8Array,
    config?: ConstructorParameters<typeof WalletManagerBtc>[1]
  ) => InstanceType<Parameters<WDK['registerWallet']>[1]>)

async function main() {
  // 1. Generate a 64-byte binary seed (Uint8Array) and split into 3 shares (2-of-3 threshold)
  const seedBytes = crypto.getRandomValues(new Uint8Array(64))
  const shares = await split(seedBytes, 3, 2)

  // Overwrite the initial seed buffer in-place immediately after splitting
  seedBytes.fill(0)
  console.log('1. Split 64-byte binary seed into 3 Shamir shares (threshold: 2)')
  console.log('   Initial buffer zeroed:', seedBytes.every((b) => b === 0))

  // 2. Just-in-Time (JIT) reconstruction directly into a mutable Uint8Array (no JS string created)
  const reconstructedBytes = await combine([shares[0], shares[2]])

  console.log('\n2. Reconstructed binary seed JIT (before zeroing):')
  console.log('   Buffer hex preview:', Buffer.from(reconstructedBytes).toString('hex').slice(0, 32) + '...')

  // 3. Pass the Uint8Array directly to WDK, then immediately overwrite it in-place
  const wdk = new WDK(reconstructedBytes)
    .registerWallet('ethereum', WalletManagerEvm, {
      provider: 'https://eth.llamarpc.com',
    })
    .registerWallet(
      'bitcoin',
      WalletManagerBtc as unknown as BtcWalletManagerCompat,
      {
        network: 'bitcoin',
      }
    )

  // Keep direct references to the derived accounts to test them after dispose()
  const ethAccount = await wdk.getAccount('ethereum', 0)
  const btcAccount = await wdk.getAccount('bitcoin', 0)

  try {
    console.log('\n3. Derived multi-chain accounts:')
    console.log('   ETH address:', await ethAccount.getAddress())
    console.log('   BTC address:', await btcAccount.getAddress())

    // 4. Sign payloads while unlocked in memory
    const payload = 'Authorize JIT multi-chain operation'
    const ethSig = await ethAccount.sign(payload)
    const btcSig = await btcAccount.sign(payload)

    console.log('\n4. Signed payloads:')
    console.log('   ETH signature:', ethSig.slice(0, 42) + '...')
    console.log('   BTC signature:', btcSig.slice(0, 42) + '...')
  } finally {
    // 5. Wipe WDK internal keys, zero out recontructed seed and trigger GC if Node was started with --expose-gc
    wdk.dispose()
    reconstructedBytes.fill(0)
    global.gc?.()
    console.log('\n5. Called wdk.dispose() — internal wallet keys wiped')
  }

  // 6. Proof of zeroing & post-dispose lockout
  console.log('\n6. Verification after zeroing & dispose():')
  console.log('   Initial buffer all zeros:', seedBytes.every((b) => b === 0))
  console.log('   Reconstructed buffer all zeros:', reconstructedBytes.every((b) => b === 0))
  console.log('   Reconstructed buffer hex:', Buffer.from(reconstructedBytes).toString('hex').slice(0, 32) + '...')

  for (const [label, fn] of [
    ['Existing ethAccount.sign()', () => ethAccount.sign('Post-dispose test')],
    ['Existing btcAccount.sign()', () => btcAccount.sign('Post-dispose test')],
    ['New wdk.getAccount()', () => wdk.getAccount('ethereum', 0)],
  ] as const) {
    try {
      await fn()
      console.log(`   [FAIL] ${label} unexpectedly succeeded`)
    } catch (err) {
      console.log(`   [PASS] ${label} blocked -> ${(err as Error).message}`)
    }
  }
}

main().catch(console.error)
