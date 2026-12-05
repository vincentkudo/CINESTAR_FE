import { useState } from 'react'
import Button from '../Button'
import ConfirmModal from '../ConfirmModal'
import Icon from '../Icon'
import { deleteReview } from '../../api/review'
import {
  formatReviewAuthorLabel,
  formatReviewDateTime,
  readStoredCurrentUser,
} from '../../utils/reviewDisplay'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import ReviewComments from './ReviewComments'
import ReviewForm from './ReviewForm'
import StarRating from './StarRating'

function ReviewCard({ review, onUpdated, onDeleted }) {
  const currentUser = readStoredCurrentUser()
  const currentUserId = currentUser?.id
  const isOwner = currentUserId && String(review.userId) === String(currentUserId)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await deleteReview(review.id)
      setConfirmDelete(false)
      onDeleted?.(review.id)
    } finally {
      setDeleting(false)
    }
  }

  if (editing) {
    return (
      <div className="space-y-3">
        <ReviewForm
          initialValues={{
            rating: review.rating,
            title: review.title || '',
            content: review.content || '',
            mediaUrls: review.mediaUrls || [],
          }}
          submitLabel="Cập nhật đánh giá"
          onCancel={() => setEditing(false)}
          onSubmit={async (payload) => {
            await onUpdated?.(review.id, payload)
            setEditing(false)
          }}
        />
      </div>
    )
  }

  return (
    <>
      <article className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-bold text-slate-900 dark:text-white">
              {formatReviewAuthorLabel(review.userId, currentUserId, currentUser?.name, review.name)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{formatReviewDateTime(review.createdAt)}</p>
          </div>
          <div className="flex items-center gap-2">
            <StarRating value={review.rating} size="sm" />
            {isOwner ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-2 text-amber-500"
                  onClick={() => setEditing(true)}
                >
                  <Icon name="edit" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="p-2 text-red-500"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Icon name="delete" />
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {review.title ? (
          <h4 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">{review.title}</h4>
        ) : null}
        <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{review.content}</p>

        {Array.isArray(review.mediaUrls) && review.mediaUrls.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-3">
            {review.mediaUrls.map((url) => (
              <a key={url} href={resolveMediaUrl(url)} target="_blank" rel="noreferrer">
                <img
                  src={resolveMediaUrl(url)}
                  alt=""
                  className="h-28 w-28 rounded-xl object-cover border border-primary/15 hover:opacity-90 transition-opacity"
                />
              </a>
            ))}
          </div>
        ) : null}

        <ReviewComments reviewId={review.id} />
      </article>

      <ConfirmModal
        isOpen={confirmDelete}
        title="Xóa đánh giá"
        message="Bạn có chắc muốn xóa đánh giá này? Hành động không thể hoàn tác."
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
        disableConfirm={deleting}
      />
    </>
  )
}

export default ReviewCard
