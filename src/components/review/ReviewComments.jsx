import { useEffect, useState } from 'react'
import Button from '../Button'
import Icon from '../Icon'
import {
  buildCommentSearchBody,
  createReviewComment,
  deleteComment,
  replyToComment,
  searchCommentReplies,
  searchReviewComments,
  updateComment,
} from '../../api/review'
import { formatReviewAuthorLabel, formatReviewDateTime, readStoredCurrentUser } from '../../utils/reviewDisplay'
import { resolveMediaUrl } from '../../utils/mediaUrl'

function CommentItem({
  comment,
  currentUserId,
  currentUserName,
  onChanged,
  depth = 0,
  allowReply = true,
}) {
  const isOwner = currentUserId && String(comment.userId) === String(currentUserId)
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(comment.content || '')
  const [submitting, setSubmitting] = useState(false)
  const [showReplyForm, setShowReplyForm] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [replies, setReplies] = useState([])
  const [repliesLoaded, setRepliesLoaded] = useState(false)
  const [repliesLoading, setRepliesLoading] = useState(false)
  const [replyCursor, setReplyCursor] = useState(null)
  const [replyHasNext, setReplyHasNext] = useState(false)

  const loadReplies = async ({ append = false, cursor = null } = {}) => {
    setRepliesLoading(true)
    try {
      const data = await searchCommentReplies(
        comment.id,
        buildCommentSearchBody({ cursor, size: 10 }),
        { guest: !currentUserId },
      )
      const items = data?.data || []
      setReplies((prev) => (append ? [...prev, ...items] : items))
      setReplyCursor(data?.nextCursor || null)
      setReplyHasNext(Boolean(data?.hasNext))
      setRepliesLoaded(true)
    } finally {
      setRepliesLoading(false)
    }
  }

  const handleToggleReplies = async () => {
    if (repliesLoaded) {
      setRepliesLoaded((v) => !v)
      return
    }
    await loadReplies()
  }

  const handleSaveEdit = async () => {
    const text = String(content || '').trim()
    if (!text) return
    setSubmitting(true)
    try {
      await updateComment(comment.id, { content: text, mediaUrls: comment.mediaUrls || [] })
      setEditing(false)
      onChanged?.()
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setSubmitting(true)
    try {
      await deleteComment(comment.id)
      onChanged?.()
    } finally {
      setSubmitting(false)
    }
  }

  const handleReply = async () => {
    const text = String(replyContent || '').trim()
    if (!text) return
    setSubmitting(true)
    try {
      await replyToComment(comment.id, { content: text, mediaUrls: [] })
      setReplyContent('')
      setShowReplyForm(false)
      if (!repliesLoaded) {
        await loadReplies()
      } else {
        await loadReplies()
      }
      onChanged?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={depth > 0 ? 'ml-6 border-l border-primary/15 pl-4' : ''}>
      <div className="rounded-xl bg-slate-50 dark:bg-primary/5 border border-slate-200 dark:border-primary/15 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-sm text-slate-900 dark:text-white">
              {formatReviewAuthorLabel(comment.userId, currentUserId, currentUserName)}
            </p>
            <p className="text-xs text-slate-500">{formatReviewDateTime(comment.createdAt)}</p>
          </div>
          {isOwner ? (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="p-1.5 text-amber-500"
                onClick={() => setEditing((v) => !v)}
                disabled={submitting}
              >
                <Icon name="edit" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="p-1.5 text-red-500"
                onClick={handleDelete}
                disabled={submitting}
              >
                <Icon name="delete" />
              </Button>
            </div>
          ) : null}
        </div>

        {editing ? (
          <div className="mt-3 space-y-2">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              className="surface-input w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <div className="flex gap-2">
              <Button size="sm" variant="primary" onClick={handleSaveEdit} disabled={submitting}>
                Lưu
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={submitting}>
                Huỷ
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{comment.content}</p>
        )}

        {Array.isArray(comment.mediaUrls) && comment.mediaUrls.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {comment.mediaUrls.map((url) => (
              <img
                key={url}
                src={resolveMediaUrl(url)}
                alt=""
                className="size-16 rounded-lg object-cover border border-primary/15"
              />
            ))}
          </div>
        ) : null}

        {depth === 0 && currentUserId && allowReply ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-primary px-2"
              onClick={() => setShowReplyForm((v) => !v)}
            >
              Trả lời
            </Button>
            <Button variant="ghost" size="sm" className="text-slate-500 px-2" onClick={handleToggleReplies}>
              {repliesLoaded ? 'Ẩn phản hồi' : 'Xem phản hồi'}
            </Button>
          </div>
        ) : null}

        {showReplyForm ? (
          <div className="mt-3 space-y-2">
            <textarea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              rows={2}
              placeholder="Viết phản hồi..."
              className="surface-input w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <Button size="sm" variant="primary" onClick={handleReply} disabled={submitting}>
              Gửi phản hồi
            </Button>
          </div>
        ) : null}
      </div>

      {depth === 0 && repliesLoaded ? (
        <div className="mt-3 space-y-3">
          {replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              currentUserId={currentUserId}
              currentUserName={currentUserName}
              onChanged={() => loadReplies()}
              depth={1}
              allowReply={false}
            />
          ))}
          {replyHasNext ? (
            <Button variant="ghost" size="sm" onClick={() => loadReplies({ append: true, cursor: replyCursor })} disabled={repliesLoading}>
              {repliesLoading ? 'Đang tải...' : 'Xem thêm phản hồi'}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function ReviewComments({ reviewId, refreshKey = 0 }) {
  const currentUser = readStoredCurrentUser()
  const currentUserId = currentUser?.id
  const currentUserName = currentUser?.name
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const [cursor, setCursor] = useState(null)
  const [hasNext, setHasNext] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadComments = async ({ append = false, nextCursor = null } = {}) => {
    setLoading(true)
    try {
      const data = await searchReviewComments(
        reviewId,
        buildCommentSearchBody({ cursor: nextCursor, size: 10 }),
        { guest: !currentUserId },
      )
      const items = data?.data || []
      setComments((prev) => (append ? [...prev, ...items] : items))
      setCursor(data?.nextCursor || null)
      setHasNext(Boolean(data?.hasNext))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!expanded) return
    loadComments()
  }, [reviewId, expanded, refreshKey])

  const handleCreateComment = async () => {
    const text = String(newComment || '').trim()
    if (!text || !currentUserId) return
    setSubmitting(true)
    try {
      await createReviewComment(reviewId, { content: text, mediaUrls: [] })
      setNewComment('')
      await loadComments()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-4 border-t border-slate-200 dark:border-primary/15 pt-4">
      <Button variant="ghost" size="sm" className="text-primary px-0" onClick={() => setExpanded((v) => !v)}>
        <Icon name="chat_bubble_outline" />
        {expanded ? 'Ẩn bình luận' : 'Xem bình luận'}
      </Button>

      {expanded ? (
        <div className="mt-4 space-y-4">
          {currentUserId ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                rows={2}
                placeholder="Viết bình luận..."
                className="surface-input flex-1 rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              <Button variant="primary" onClick={handleCreateComment} disabled={submitting || !newComment.trim()}>
                Gửi
              </Button>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Đăng nhập để bình luận.</p>
          )}

          {loading && comments.length === 0 ? (
            <p className="text-sm text-slate-500">Đang tải bình luận...</p>
          ) : null}

          {!loading && comments.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có bình luận.</p>
          ) : null}

          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              currentUserId={currentUserId}
              currentUserName={currentUserName}
              onChanged={() => loadComments()}
            />
          ))}

          {hasNext ? (
            <Button variant="ghost" size="sm" onClick={() => loadComments({ append: true, nextCursor: cursor })} disabled={loading}>
              {loading ? 'Đang tải...' : 'Xem thêm bình luận'}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export default ReviewComments
