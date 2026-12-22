import { useEffect, useState } from "react"
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth"
import { collection, query, where, getDocs, doc, updateDoc, writeBatch } from "firebase/firestore"
import { db } from "../firebase/config"
import { toSlug } from "../slug"

// Access is enforced by the Firestore rules, not by this page.
const auth = getAuth(db.app)

function AdminPage() {
  const [user, setUser] = useState(undefined) // undefined until Firebase restores the session
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => onAuthStateChanged(auth, setUser), [])

  useEffect(() => {
    if (!user) return
    const fetchPending = async () => {
      try {
        const snapshot = await getDocs(query(collection(db, "pendingCompanies"), where("status", "==", "pending")))
        setPending(snapshot.docs.map(d => {
          const { name, city, industry } = d.data()
          // Submissions are public input, so force the fields to text
          return { id: d.id, name: String(name ?? "").trim(), city: String(city ?? "").trim(), industry: String(industry ?? "").trim() }
        }))
      } catch (e) {
        setError(e.message)
      }
    }
    fetchPending()
  }, [user])

  const run = async (action) => {
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  const removeFromList = (id) => setPending(prev => prev.filter(p => p.id !== id))

  const approve = ({ id, name, city, industry }) => run(async () => {
    const slug = toSlug(name)
    if (!slug) throw new Error("This name has no letters or numbers. Reject it instead.")

    const companies = await getDocs(collection(db, "companies"))
    if (companies.docs.some(d => d.data().slug === slug || toSlug(d.data().name) === slug)) {
      throw new Error(`"${name}" is already listed. Reject this duplicate.`)
    }

    const batch = writeBatch(db)
    batch.set(doc(collection(db, "companies")), { name, slug, city, industry, lalaScore: 0, voteCount: 0 })
    batch.update(doc(db, "pendingCompanies", id), { status: "approved" })
    await batch.commit()
    removeFromList(id)
  })

  const reject = ({ id }) => run(async () => {
    await updateDoc(doc(db, "pendingCompanies", id), { status: "rejected" })
    removeFromList(id)
  })

  const logOut = () => run(async () => {
    await signOut(auth)
    setPending(null)
  })

  return (
    <div style={{ maxWidth: '700px', margin: '0 auto', padding: '40px 20px' }}>
      <h1 style={{ fontSize: '32px', marginBottom: '24px' }}>Pending companies</h1>

      {error && <p role="alert" style={{ color: '#ef4444', marginBottom: '16px' }}>{error}</p>}

      {user === undefined && <p style={{ color: '#888' }}>Loading...</p>}

      {user === null && (
        <button
          disabled={busy}
          onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}
          style={{ ...buttonStyle, color: '#f97316' }}
        >
          Sign in with Google
        </button>
      )}

      {user && (
        <>
          <p style={{ color: '#888', fontSize: '13px', marginBottom: '24px' }}>
            Your user ID: {user.uid}{' '}
            <button disabled={busy} onClick={logOut} style={buttonStyle}>Sign out</button>
          </p>

          {!pending && !error && <p style={{ color: '#888' }}>Loading...</p>}
          {pending?.length === 0 && <p style={{ color: '#888' }}>Nothing to review.</p>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {pending?.map(p => (
              <div key={p.id} style={{
                backgroundColor: '#1a1a1a',
                border: '1px solid #2a2a2a',
                borderRadius: '12px',
                padding: '20px 24px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}>
                <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <div style={{ fontSize: '17px', fontWeight: '600' }}>{p.name}</div>
                  <div style={{ fontSize: '13px', color: '#888' }}>{p.city || "No city"} · {p.industry || "No industry"}</div>
                </div>
                <button disabled={busy} onClick={() => approve(p)} style={{ ...buttonStyle, color: '#22c55e' }}>Approve</button>
                <button disabled={busy} onClick={() => reject(p)} style={{ ...buttonStyle, color: '#ef4444' }}>Reject</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

const buttonStyle = {
  padding: '8px 16px',
  backgroundColor: 'transparent',
  border: '1px solid #333',
  color: '#888',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '14px',
}

export default AdminPage
