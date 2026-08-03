import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FILE_BASE_URL } from '../api/client';
import { updateClaim } from '../api/claims';
import StatusBadge from './StatusBadge';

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

export default function ClaimReviewModal({ claim, onClose }) {
  const [status, setStatus] = useState(claim.status);
  const [approvedAmount, setApprovedAmount] = useState(claim.approvedAmount ?? claim.claimAmount);
  const [comments, setComments] = useState(claim.insurerComments || '');
  const [validationError, setValidationError] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => updateClaim(claim._id, { 
      status, 
      approvedAmount: status === 'Approved' ? Number(approvedAmount) : 0, 
      insurerComments: comments 
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allClaims'] });
      queryClient.invalidateQueries({ queryKey: ['claimsStats'] });
      onClose();
    },
  });

  const handlePreSubmit = (event) => {
    event.preventDefault();
    if (status === 'Approved' && (Number(approvedAmount) <= 0 || Number(approvedAmount) > claim.claimAmount)) {
      setValidationError(`Approved amount must be positive and cannot exceed original claimed amount (₹${claim.claimAmount}).`);
      return;
    }
    if (status === 'Rejected' && !comments.trim()) {
      setValidationError('Comments are required when rejecting a claim.');
      return;
    }
    setValidationError('');
    setShowConfirm(true);
  };

  const handleConfirmedSubmit = () => {
    setShowConfirm(false);
    mutation.mutate();
  };

  const error = validationError || mutation.error?.response?.data?.error?.message;

  return (
    <>
      <div className="modal-backdrop" style={{ zIndex: 900 }}>
        <section className="modal review-modal" role="dialog" aria-modal="true" aria-labelledby="review-title" style={{ width: 'min(100%, 750px)' }}>
          <div className="modal-heading">
            <h2 id="review-title">Review Claim</h2>
            <button className="close-button" onClick={onClose} aria-label="Close review">×</button>
          </div>

          <div className="review-modal-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginTop: '16px' }}>
            {/* Left Column: Claim Info & Document Viewer */}
            <div className="claim-info-col" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="claim-summary" style={{ margin: 0, padding: '16px', background: 'var(--color-bg)', borderRadius: '8px' }}>
                <p style={{ margin: '0 0 6px' }}><strong>Patient:</strong> {claim.name} ({claim.email})</p>
                <p style={{ margin: '0 0 6px' }}><strong>Claim Amount:</strong> <span style={{ fontWeight: 600 }}>₹{claim.claimAmount}</span></p>
                <p style={{ margin: '0 0 6px' }}><strong>Category:</strong> <span className="badge-category">{claim.category || 'General'}</span></p>
                <p style={{ margin: '0 0 6px' }}><strong>Submission Date:</strong> {new Date(claim.submissionDate).toLocaleDateString()}</p>
                <div style={{ margin: '8px 0' }}><StatusBadge status={claim.status}/></div>
                <p style={{ margin: '8px 0 0', color: 'var(--color-text-muted)', fontSize: '0.95em' }}><strong>Description:</strong> {claim.description}</p>
              </div>

              {claim.documentPath ? (
                <div className="document-preview-section">
                  <h4 style={{ margin: '8px 0' }}>Uploaded Receipt Preview</h4>
                  <DocumentViewer documentPath={claim.documentPath} />
                  <a href={`${FILE_BASE_URL}${claim.documentPath}`} download className="button button-secondary" target="_blank" rel="noreferrer" style={{ marginTop: '10px', display: 'inline-block', width: '100%', textAlign: 'center', textDecoration: 'none' }}>
                    📥 Download Original Document
                  </a>
                </div>
              ) : (
                <div style={{ padding: '24px', textAlign: 'center', background: 'var(--color-bg)', borderRadius: '8px', border: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                  📄 No receipt uploaded for this claim.
                </div>
              )}
            </div>

            {/* Right Column: Review Form */}
            <div className="review-form-col">
              <h4 style={{ margin: '0 0 12px' }}>Decision & Feedback</h4>
              <form onSubmit={handlePreSubmit}>
                {/* Custom Approve / Reject buttons */}
                <div className="form-group">
                  <label>Select Status</label>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                    <button 
                      type="button" 
                      onClick={() => { setStatus('Approved'); setValidationError(''); }}
                      className="button"
                      style={{
                        flex: 1,
                        background: status === 'Approved' ? 'var(--approved)' : 'var(--color-surface)',
                        color: status === 'Approved' ? '#fff' : 'var(--approved)',
                        border: '2px solid var(--approved)',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      ✓ Approve
                    </button>
                    <button 
                      type="button" 
                      onClick={() => { setStatus('Rejected'); setValidationError(''); }}
                      className="button"
                      style={{
                        flex: 1,
                        background: status === 'Rejected' ? 'var(--rejected)' : 'var(--color-surface)',
                        color: status === 'Rejected' ? '#fff' : 'var(--rejected)',
                        border: '2px solid var(--rejected)',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      ✗ Reject
                    </button>
                  </div>
                </div>

                {status === 'Approved' && (
                  <div className="form-group" style={{ animation: 'fadeIn 0.2s ease' }}>
                    <label htmlFor="approved-amount">Approved Amount (₹)</label>
                    <input 
                      id="approved-amount" 
                      type="number" 
                      min="0" 
                      step="0.01" 
                      value={approvedAmount} 
                      onChange={(event) => setApprovedAmount(event.target.value)} 
                      required
                    />
                    <small style={{ color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' }}>Patient claimed ₹{claim.claimAmount}</small>
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="comments">Insurer Comments {status === 'Rejected' && <span style={{ color: 'var(--rejected)' }}>*</span>}</label>
                  <textarea 
                    id="comments" 
                    placeholder="Enter review notes, guidelines reference or reason for rejection..."
                    value={comments} 
                    onChange={(event) => setComments(event.target.value)} 
                    required={status === 'Rejected'}
                  />
                </div>

                {error && <p className="error" role="alert" style={{ margin: '12px 0 0' }}>{error}</p>}

                <div className="actions" style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                  <button className="button button-secondary" type="button" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
                  <button className="button button-primary" type="submit" disabled={mutation.isPending} style={{ flex: 1 }}>
                    {mutation.isPending ? 'Saving…' : 'Submit Review'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </div>

      {/* Confirmation Dialog Overlay */}
      {showConfirm && (
        <div className="modal-backdrop confirmation-backdrop" style={{ zIndex: 1000, background: 'rgba(0,0,0,0.6)' }}>
          <section className="modal confirmation-dialog" style={{ width: 'min(100%, 420px)', padding: '24px', textAlign: 'center', boxShadow: '0 8px 30px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 12px' }}>Confirm Decision</h3>
            <p>Are you sure you want to <strong>{status}</strong> this claim?</p>
            {status === 'Approved' ? (
              <p style={{ background: 'var(--approved-bg)', color: 'var(--approved)', padding: '10px', borderRadius: '6px', fontWeight: 600 }}>
                Approved Amount: ₹{approvedAmount}
              </p>
            ) : (
              <p style={{ background: 'var(--rejected-bg)', color: 'var(--rejected)', padding: '10px', borderRadius: '6px', fontWeight: 600 }}>
                Rejected (₹0 approved)
              </p>
            )}
            <div className="actions" style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'center' }}>
              <button className="button button-secondary" onClick={() => setShowConfirm(false)}>Cancel</button>
              <button className="button button-primary" onClick={handleConfirmedSubmit}>
                Confirm Submit
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}