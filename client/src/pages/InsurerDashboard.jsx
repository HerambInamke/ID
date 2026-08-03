import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAllClaims, fetchClaimsStats } from '../api/claims';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import ClaimReviewModal from '../components/ClaimReviewModal';

const blankFilters = { status: '', dateFrom: '', dateTo: '', minAmount: '', maxAmount: '' };

export default function InsurerDashboard() {
  const [draft, setDraft] = useState(blankFilters);
  const [filters, setFilters] = useState(blankFilters);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClaim, setSelectedClaim] = useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  // Queries
  const statsQuery = useQuery({ 
    queryKey: ['claimsStats'], 
    queryFn: fetchClaimsStats 
  });
  
  const claimsQuery = useQuery({ 
    queryKey: ['allClaims', filters], 
    queryFn: () => fetchAllClaims(filters) 
  });

  const rawClaims = claimsQuery.data?.claims || [];
  const stats = statsQuery.data || { 
    totalClaims: 0, 
    pendingClaims: 0, 
    approvedClaims: 0, 
    rejectedClaims: 0, 
    totalClaimedAmount: 0, 
    totalApprovedAmount: 0, 
    reviewedByMeCount: 0 
  };

  // Client-side text search (filtering patient name, email, or description)
  const filteredClaims = rawClaims.filter((claim) => {
    const term = searchTerm.toLowerCase();
    return (
      claim.name.toLowerCase().includes(term) ||
      claim.email.toLowerCase().includes(term) ||
      claim.description.toLowerCase().includes(term) ||
      (claim.category || '').toLowerCase().includes(term) ||
      claim._id.toLowerCase().includes(term)
    );
  });

  // Paginated claims
  const totalPages = Math.ceil(filteredClaims.length / ITEMS_PER_PAGE);
  const paginatedClaims = filteredClaims.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const resetFilters = () => {
    setDraft(blankFilters);
    setFilters(blankFilters);
    setSearchTerm('');
    setCurrentPage(1);
  };

  return (
    <>
      <Navbar />
      <main className="container">
        <p className="eyebrow">Claims review</p>
        <h1>Insurer Dashboard</h1>

        {/* Statistics Panel */}
        <section className="dashboard-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          <div className="stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Total Claims</span>
            <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0 0', fontFamily: 'monospace' }}>{stats.totalClaims}</div>
          </div>
          
          <div className="stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px', borderLeft: '4px solid var(--pending)' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Pending Claims</span>
            <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0 0', color: 'var(--pending)', fontFamily: 'monospace' }}>{stats.pendingClaims}</div>
          </div>

          <div className="stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px', borderLeft: '4px solid var(--approved)' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Approved Claims</span>
            <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0 0', color: 'var(--approved)', fontFamily: 'monospace' }}>{stats.approvedClaims}</div>
          </div>

          <div className="stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px', borderLeft: '4px solid var(--rejected)' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Rejected Claims</span>
            <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0 0', color: 'var(--rejected)', fontFamily: 'monospace' }}>{stats.rejectedClaims}</div>
          </div>

          <div className="stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Total Claimed</span>
            <div style={{ fontSize: '24px', fontWeight: 700, margin: '8px 0 0', fontFamily: 'monospace' }}>₹{stats.totalClaimedAmount}</div>
          </div>

          <div className="stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Total Approved</span>
            <div style={{ fontSize: '24px', fontWeight: 700, margin: '8px 0 0', color: 'var(--approved)', fontFamily: 'monospace' }}>₹{stats.totalApprovedAmount}</div>
          </div>

          <div className="stat-card highlight-card" style={{ background: 'var(--color-primary)', color: '#fff', border: '1px solid var(--color-primary)', borderRadius: '8px', padding: '16px' }}>
            <span style={{ fontSize: '0.85em', fontWeight: 600, opacity: 0.85, textTransform: 'uppercase' }}>Reviewed By You</span>
            <div style={{ fontSize: '28px', fontWeight: 700, margin: '8px 0 0', fontFamily: 'monospace' }}>{stats.reviewedByMeCount}</div>
          </div>
        </section>

        {/* Filters Panel */}
        <section className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ margin: '0 0 16px', fontSize: '1.1em' }}>Filter & Search Claims</h3>
          <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label>Search Patient/Details</label>
              <input 
                type="text" 
                placeholder="Search name, description..." 
                value={searchTerm} 
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }} 
              />
            </div>
            
            <div className="form-group" style={{ margin: 0 }}>
              <label>Status</label>
              <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                <option value="">All statuses</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
              </select>
            </div>
            
            <div className="form-group" style={{ margin: 0 }}>
              <label>Date From</label>
              <input type="date" value={draft.dateFrom} onChange={(e) => setDraft({ ...draft, dateFrom: e.target.value })} />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label>Date To</label>
              <input type="date" value={draft.dateTo} onChange={(e) => setDraft({ ...draft, dateTo: e.target.value })} />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label>Min Amount (₹)</label>
              <input type="number" min="0" placeholder="Min" value={draft.minAmount} onChange={(e) => setDraft({ ...draft, minAmount: e.target.value })} />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label>Max Amount (₹)</label>
              <input type="number" min="0" placeholder="Max" value={draft.maxAmount} onChange={(e) => setDraft({ ...draft, maxAmount: e.target.value })} />
            </div>
          </div>
          
          <div className="actions" style={{ marginTop: '16px', display: 'flex', gap: '12px' }}>
            <button className="button button-primary" onClick={() => { setFilters(draft); setCurrentPage(1); }}>Apply Filters</button>
            <button className="button button-secondary" onClick={resetFilters}>Reset</button>
          </div>
        </section>

        {/* Claims List Table */}
        {claimsQuery.isLoading ? (
          <div className="skeleton-container" style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '20px' }}>
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton-row" style={{ height: '60px', borderRadius: '8px', background: 'linear-gradient(90deg, #eceff1 25%, #f6f7f8 50%, #eceff1 75%)', backgroundSize: '200% 100%', animation: 'skeletonGlow 1.5s infinite' }} />
            ))}
          </div>
        ) : claimsQuery.isError ? (
          <p className="error">{claimsQuery.error.response?.data?.error?.message || 'Unable to load claims.'}</p>
        ) : !filteredClaims.length ? (
          <div className="card empty-state" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-muted)' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔍</div>
            <h3>No matching claims found</h3>
            <p>Try adjustments to search keywords or filters.</p>
          </div>
        ) : (
          <div>
            <section className="card table-wrap" style={{ padding: 0 }}>
              <table>
                <thead>
                  <tr>
                    <th>Claim ID</th>
                    <th>Patient Name</th>
                    <th>Email</th>
                    <th>Category</th>
                    <th>Submitted Date</th>
                    <th>Claim Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedClaims.map((claim) => (
                    <tr key={claim._id} className="table-row-hover">
                      <td className="data" style={{ fontWeight: 600 }}>#{claim._id.substring(claim._id.length - 8).toUpperCase()}</td>
                      <td>{claim.name}</td>
                      <td><small>{claim.email}</small></td>
                      <td><span className="badge-category">{claim.category || 'General'}</span></td>
                      <td className="data">{new Date(claim.submissionDate).toLocaleDateString()}</td>
                      <td className="data" style={{ fontWeight: 600 }}>₹{claim.claimAmount}</td>
                      <td><StatusBadge status={claim.status} /></td>
                      <td>
                        <button className="button button-secondary" onClick={() => setSelectedClaim(claim)} style={{ padding: '6px 12px', fontSize: '0.85em' }}>
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="pagination" style={{ display: 'flex', justifyItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '20px' }}>
                <button 
                  className="button button-secondary" 
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  ◀ Prev
                </button>
                <span style={{ alignSelf: 'center', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                  Page {currentPage} of {totalPages}
                </span>
                <button 
                  className="button button-secondary" 
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next ▶
                </button>
              </div>
            )}
          </div>
        )}

        {/* Claim Review Modal */}
        {selectedClaim && (
          <ClaimReviewModal 
            claim={selectedClaim} 
            onClose={() => setSelectedClaim(null)} 
          />
        )}
      </main>
    </>
  );
}