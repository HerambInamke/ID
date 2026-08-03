import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FILE_BASE_URL } from '../api/client';
import { updateClaim } from '../api/claims';
import StatusBadge from './StatusBadge';

export default function ClaimReviewModal({ claim, onClose }) {
  const [status, setStatus] = useState(claim.status);
  const [approvedAmount, setApprovedAmount] = useState(claim.approvedAmount ?? '');
  const [comments, setComments] = useState(claim.insurerComments || '');
  const [validationError, setValidationError] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => updateClaim(claim._id, { status, approvedAmount: approvedAmount === '' ? undefined : Number(approvedAmount), insurerComments: comments }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allClaims'] });
      onClose();
    },
  });

  const submit = (event) => {
    event.preventDefault();
    if (status === 'Approved' && Number(approvedAmount) <= 0) {
      setValidationError('Approved claims require a positive approved amount.');
      return;
    }
    setValidationError('');
    mutation.mutate();
  };

  const error = validationError || mutation.error?.response?.data?.error?.message;

  return (
    <div className="modal-backdrop">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
        <div className="modal-heading"><h2 id="review-title">Review claim</h2><button className="close-button" onClick={onClose} aria-label="Close review">×</button></div>
        <div className="claim-summary"><p><strong>{claim.name}</strong> · {claim.email}</p><p className="data">₹{claim.claimAmount} · {new Date(claim.submissionDate).toLocaleDateString()}</p><StatusBadge status={claim.status}/><p>{claim.description}</p>{claim.documentPath && <a href={`${FILE_BASE_URL}${claim.documentPath}`} target="_blank" rel="noreferrer">View document</a>}</div>
        <form onSubmit={submit}>
          <div className="form-group"><label htmlFor="claim-status">Status</label><select id="claim-status" value={status} onChange={(event) => setStatus(event.target.value)}><option>Pending</option><option>Approved</option><option>Rejected</option></select></div>
          <div className="form-group"><label htmlFor="approved-amount">Approved amount</label><input id="approved-amount" type="number" min="0" step="0.01" value={approvedAmount} onChange={(event) => setApprovedAmount(event.target.value)} /></div>
          <div className="form-group"><label htmlFor="comments">Insurer comments</label><textarea id="comments" value={comments} onChange={(event) => setComments(event.target.value)} /></div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save review'}</button></div>
        </form>
      </section>
    </div>
  );
}