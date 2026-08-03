import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FILE_BASE_URL } from '../api/client';
import { fetchMyClaims, submitClaim } from '../api/claims';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';

const CATEGORIES = ['Dental', 'Consultation', 'Surgery', 'Diagnostics', 'Pharmacy', 'Others'];

function DocumentViewer({ documentPath }) {
  const isPDF = documentPath.toLowerCase().endsWith('.pdf');
  const fullUrl = `${FILE_BASE_URL}${documentPath}`;

  if (isPDF) {
    return (
      <iframe 
        src={fullUrl} 
        width="100%" 
        height="350px" 
        style={{ border: '1px solid var(--color-border)', borderRadius: '8px' }} 
        title="Document Preview"
      />
    );
  }

  return (
    <div style={{ textAlign: 'center', background: '#f8fafc', padding: '16px', borderRadius: '8px' }}>
      <img 
        src={fullUrl} 
        alt="Receipt Preview" 
        style={{ maxWidth: '100%', maxHeight: '350px', borderRadius: '8px', objectFit: 'contain' }} 
      />
    </div>
  );
}

function ClaimTimeline({ claim }) {
  const steps = [
    { label: 'Submitted', date: claim.submissionDate, status: 'completed' },
    { 
      label: 'Under Review', 
      date: claim.status !== 'Pending' ? claim.reviewedAt : null, 
      status: claim.status === 'Pending' ? 'active' : 'completed' 
    },
    { 
      label: claim.status === 'Rejected' ? 'Rejected' : 'Approved', 
      date: claim.reviewedAt, 
      status: claim.status === 'Pending' ? 'upcoming' : (claim.status === 'Approved' ? 'approved' : 'rejected') 
    }
  ];

  return (
    <div className="timeline-container">
      {steps.map((step, idx) => (
        <div key={idx} className={`timeline-step ${step.status}`}>
          <div className="timeline-dot">
            {step.status === 'completed' || step.status === 'approved' ? '✓' : step.status === 'rejected' ? '✗' : idx + 1}
          </div>
          <div className="timeline-content">
            <span className="timeline-label">{step.label}</span>
            {step.date && <span className="timeline-date">{new Date(step.date).toLocaleDateString()}</span>}
          </div>
          {idx < steps.length - 1 && <div className="timeline-line" />}
        </div>
      ))}
    </div>
  );
}

function ClaimDetailsModal({ claim, onClose }) {
  return (
    <div className="modal-backdrop">
      <section className="modal details-modal" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <div className="modal-heading">
          <h2 id="details-title">Claim Details</h2>
          <button className="close-button" onClick={onClose} aria-label="Close details">×</button>
        </div>
        
        <div className="details-body">
          <div className="details-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '20px' }}>
            <div className="details-block">
              <p className="detail-item"><strong>Claim ID:</strong> <span className="data">{claim._id}</span></p>
              <p className="detail-item"><strong>Category:</strong> <span className="badge-category">{claim.category || 'General'}</span></p>
              <p className="detail-item"><strong>Submitted By:</strong> {claim.name}</p>
              <p className="detail-item"><strong>Email:</strong> {claim.email}</p>
              <p className="detail-item"><strong>Submission Date:</strong> {new Date(claim.submissionDate).toLocaleDateString()}</p>
            </div>
            <div className="details-block">
              <p className="detail-item"><strong>Claimed Amount:</strong> <span className="currency" style={{ fontWeight: 600, fontSize: '1.1em' }}>₹{claim.claimAmount}</span></p>
              <p className="detail-item"><strong>Status:</strong> <StatusBadge status={claim.status}/></p>
              {claim.status !== 'Pending' && (
                <>
                  <p className="detail-item"><strong>Approved Amount:</strong> <span className="currency" style={{ fontWeight: 600, color: 'var(--approved)', fontSize: '1.1em' }}>₹{claim.approvedAmount ?? 0}</span></p>
                  <p className="detail-item"><strong>Reviewed Date:</strong> {claim.reviewedAt ? new Date(claim.reviewedAt).toLocaleDateString() : 'N/A'}</p>
                </>
              )}
            </div>
          </div>
          
          <div className="detail-section" style={{ marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid var(--color-border)' }}>
            <h4 style={{ margin: '0 0 8px' }}>Description</h4>
            <p className="description-text" style={{ margin: 0, color: 'var(--color-text-muted)' }}>{claim.description}</p>
          </div>

          {claim.status !== 'Pending' && claim.insurerComments && (
            <div className="detail-section insurer-feedback" style={{ marginBottom: '20px', padding: '12px', background: 'var(--color-bg)', borderRadius: '8px', borderLeft: '4px solid var(--color-primary)' }}>
              <h4 style={{ margin: '0 0 6px' }}>Insurer Remarks</h4>
              <p className="comments-text" style={{ margin: 0 }}>{claim.insurerComments}</p>
            </div>
          )}

          <div className="detail-section" style={{ marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid var(--color-border)' }}>
            <h4 style={{ margin: '0 0 12px' }}>Process Timeline</h4>
            <ClaimTimeline claim={claim} />
          </div>

          {claim.documentPath && (
            <div className="detail-section document-section">
              <h4 style={{ margin: '0 0 12px' }}>Submitted Document</h4>
              <div className="doc-preview-wrapper" style={{ marginBottom: '12px' }}>
                <DocumentViewer documentPath={claim.documentPath} />
              </div>
              <a href={`${FILE_BASE_URL}${claim.documentPath}`} download className="button button-secondary download-btn" target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
                📥 Download Document
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function DragDropUpload({ file, setFile }) {
  const [dragOver, setDragOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragOver(true);
    } else if (e.type === 'dragleave') {
      setDragOver(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      setFile(droppedFile);
      setupPreview(droppedFile);
    }
  };

  const handleChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setupPreview(selectedFile);
    }
  };

  const setupPreview = (selectedFile) => {
    if (selectedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result);
      };
      reader.readAsDataURL(selectedFile);
    } else {
      setPreviewUrl(null);
    }
  };

  const removeFile = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setFile(null);
    setPreviewUrl(null);
  };

  return (
    <div 
      className={`upload-zone ${dragOver ? 'drag-active' : ''} ${file ? 'has-file' : ''}`}
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
      style={{
        border: '2px dashed var(--color-border)',
        borderRadius: '10px',
        padding: '24px',
        textAlign: 'center',
        background: dragOver ? 'var(--pending-bg)' : 'var(--color-surface)',
        transition: 'all 0.2s ease',
        cursor: 'pointer',
        position: 'relative'
      }}
    >
      <input 
        type="file" 
        id="document" 
        name="document" 
        accept=".pdf,image/jpeg,image/png,image/webp" 
        onChange={handleChange}
        style={{ display: 'none' }}
      />
      <label htmlFor="document" className="upload-label" style={{ cursor: 'pointer', display: 'block' }}>
        {file ? (
          <div className="file-preview-info" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
            {previewUrl ? (
              <img src={previewUrl} alt="Local preview" style={{ maxWidth: '120px', maxHeight: '120px', borderRadius: '6px', objectFit: 'contain', border: '1px solid var(--color-border)' }} />
            ) : (
              <div style={{ fontSize: '48px' }}>📄</div>
            )}
            <span className="file-name" style={{ fontWeight: 600, color: 'var(--color-text)' }}>{file.name}</span>
            <span className="file-size" style={{ fontSize: '0.85em', color: 'var(--color-text-muted)' }}>({(file.size / 1024).toFixed(1)} KB)</span>
            <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
              <span className="change-link" style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '0.9em' }}>Change file</span>
              <span onClick={removeFile} style={{ color: 'var(--rejected)', fontWeight: 600, fontSize: '0.9em' }}>Remove</span>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <div className="upload-icon" style={{ fontSize: '32px' }}>📁</div>
            <p className="main-text" style={{ margin: 0, fontWeight: 500 }}>Drag & drop files here, or <span style={{ color: 'var(--color-primary)', textDecoration: 'underline' }}>browse</span></p>
            <p className="sub-text" style={{ margin: 0, fontSize: '0.85em', color: 'var(--color-text-muted)' }}>Supports PDF, JPG, PNG, WEBP (Max 5MB)</p>
          </div>
        )}
      </label>
    </div>
  );
}

export default function PatientDashboard() {
  const [tab, setTab] = useState('submit');
  const [toasts, setToasts] = useState([]);
  const [file, setFile] = useState(null);
  
  // Filtering & Sorting & Pagination States
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('date-desc');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  const [selectedClaim, setSelectedClaim] = useState(null);

  const queryClient = useQueryClient();
  const claimsQuery = useQuery({ queryKey: ['myClaims'], queryFn: fetchMyClaims, enabled: tab === 'claims' });

  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const mutation = useMutation({ 
    mutationFn: submitClaim, 
    onSuccess: () => { 
      showToast('Your claim has been submitted successfully!');
      queryClient.invalidateQueries({ queryKey: ['myClaims'] });
      setFile(null);
      setTab('claims');
    },
    onError: (err) => {
      showToast(err.response?.data?.error?.message || 'Failed to submit claim. Please try again.', 'error');
    }
  });

  const submit = (event) => { 
    event.preventDefault(); 
    const formData = new FormData(event.currentTarget);
    if (file) {
      formData.set('document', file);
    }
    mutation.mutate(formData, { 
      onSuccess: () => event.target.reset() 
    }); 
  };

  const claims = claimsQuery.data?.claims || [];

  // Filter and sort claims
  const filteredClaims = claims.filter(claim => {
    const search = searchTerm.toLowerCase();
    const matchesSearch = (
      claim.name.toLowerCase().includes(search) ||
      claim.description.toLowerCase().includes(search) ||
      (claim.category || '').toLowerCase().includes(search) ||
      claim._id.toLowerCase().includes(search)
    );
    const matchesCategory = categoryFilter === '' || claim.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const sortedClaims = [...filteredClaims].sort((a, b) => {
    if (sortBy === 'date-desc') return new Date(b.submissionDate) - new Date(a.submissionDate);
    if (sortBy === 'date-asc') return new Date(a.submissionDate) - new Date(b.submissionDate);
    if (sortBy === 'amount-desc') return b.claimAmount - a.claimAmount;
    if (sortBy === 'amount-asc') return a.claimAmount - b.claimAmount;
    return 0;
  });

  const totalPages = Math.ceil(sortedClaims.length / ITEMS_PER_PAGE);
  const paginatedClaims = sortedClaims.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <>
      <Navbar/>
      
      {/* Toast Notifications */}
      <div className="toast-container" style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 1000, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`} style={{
            background: t.type === 'success' ? 'var(--approved-bg)' : 'var(--rejected-bg)',
            color: t.type === 'success' ? 'var(--approved)' : 'var(--rejected)',
            border: `1px solid ${t.type === 'success' ? 'var(--approved)' : 'var(--rejected)'}`,
            padding: '12px 18px',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            minWidth: '280px',
            fontWeight: 500,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            animation: 'slideIn 0.3s ease'
          }}>
            <span>{t.message}</span>
            <button onClick={() => setToasts(prev => prev.filter(item => item.id !== t.id))} style={{ background: 'transparent', border: 0, color: 'inherit', fontWeight: 'bold', marginLeft: '12px' }}>×</button>
          </div>
        ))}
      </div>

      <main className="container">
        <p className="eyebrow">Patient workspace</p>
        <h1>Patient Portal</h1>
        
        <div className="tabs">
          <button className={tab === 'submit' ? 'active' : ''} onClick={() => setTab('submit')}>Submit a claim</button>
          <button className={tab === 'claims' ? 'active' : ''} onClick={() => { setTab('claims'); claimsQuery.refetch(); }}>My claims</button>
        </div>

        {tab === 'submit' ? (
          <section className="card">
            <form onSubmit={submit}>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="name">Full name</label>
                  <input id="name" name="name" placeholder="Heramb Inamke" required />
                </div>
                
                <div className="form-group">
                  <label htmlFor="claim-email">Email</label>
                  <input id="claim-email" name="email" type="email" placeholder="john@example.com" required />
                </div>
                
                <div className="form-group">
                  <label htmlFor="amount">Claim amount (INR)</label>
                  <input id="amount" name="claimAmount" type="number" min="0.01" step="0.01" placeholder="₹ Amount" required />
                </div>

                <div className="form-group">
                  <label htmlFor="category">Claim Category</label>
                  <select id="category" name="category" required>
                    <option value="">Select Category</option>
                    {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '8px' }}>
                <label>Receipt or prescription upload</label>
                <DragDropUpload file={file} setFile={setFile} />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea id="description" name="description" placeholder="Describe the treatment or nature of medical expense..." required />
              </div>

              <button className="button button-primary" disabled={mutation.isPending} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {mutation.isPending ? 'Submitting…' : 'Submit Claim'}
              </button>
            </form>
          </section>
        ) : (
          <div>
            {/* Filter and search bar */}
            <div className="card" style={{ marginBottom: '20px', padding: '16px' }}>
              <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label>Search Claims</label>
                  <input 
                    type="text" 
                    placeholder="Search ID, desc..." 
                    value={searchTerm} 
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }} 
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label>Category</label>
                  <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}>
                    <option value="">All Categories</option>
                    {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label>Sort By</label>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                    <option value="date-desc">Newest First</option>
                    <option value="date-asc">Oldest First</option>
                    <option value="amount-desc">Amount: High to Low</option>
                    <option value="amount-asc">Amount: Low to High</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Claims Table wrapper */}
            <ClaimsTable 
              isLoading={claimsQuery.isLoading} 
              error={claimsQuery.error} 
              claims={paginatedClaims}
              onSelectClaim={setSelectedClaim}
            />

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
      </main>

      {/* Claim Details Modal */}
      {selectedClaim && (
        <ClaimDetailsModal 
          claim={selectedClaim} 
          onClose={() => setSelectedClaim(null)} 
        />
      )}
    </>
  );
}

function ClaimsTable({ isLoading, error, claims, onSelectClaim }) { 
  if (isLoading) {
    return (
      <div className="skeleton-container" style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '20px' }}>
        {[1, 2, 3].map((n) => (
          <div key={n} className="skeleton-row" style={{ height: '60px', borderRadius: '8px', background: 'linear-gradient(90deg, #eceff1 25%, #f6f7f8 50%, #eceff1 75%)', backgroundSize: '200% 100%', animation: 'skeletonGlow 1.5s infinite' }} />
        ))}
      </div>
    );
  }
  
  if (error) return <p className="error">{error.response?.data?.error?.message || 'Unable to load claims.'}</p>; 
  
  if (!claims.length) {
    return (
      <div className="card empty-state" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-text-muted)' }}>
        <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔍</div>
        <h3>No claims found</h3>
        <p>Try clearing your search query or submit a new claim above.</p>
      </div>
    );
  }
  
  return (
    <section className="card table-wrap" style={{ padding: 0 }}>
      <table>
        <thead>
          <tr>
            <th>Claim ID</th>
            <th>Category</th>
            <th>Submission Date</th>
            <th>Claim Amount</th>
            <th>Status</th>
            <th>Approved Amount</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((claim) => (
            <tr key={claim._id} className="table-row-hover">
              <td className="data" style={{ fontWeight: 600 }}>#{claim._id.substring(claim._id.length - 8).toUpperCase()}</td>
              <td><span className="badge-category">{claim.category || 'General'}</span></td>
              <td className="data">{new Date(claim.submissionDate).toLocaleDateString()}</td>
              <td className="data" style={{ fontWeight: 600 }}>₹{claim.claimAmount}</td>
              <td><StatusBadge status={claim.status}/></td>
              <td className="data" style={{ color: claim.status === 'Approved' ? 'var(--approved)' : 'inherit' }}>
                {claim.approvedAmount !== null ? `₹${claim.approvedAmount}` : '—'}
              </td>
              <td>
                <button className="button button-secondary" onClick={() => onSelectClaim(claim)} style={{ padding: '6px 12px', fontSize: '0.85em' }}>
                  View Details
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  ); 
}