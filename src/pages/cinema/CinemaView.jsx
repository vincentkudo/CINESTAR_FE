import { useNavigate, useParams } from 'react-router-dom'
import { CinemaUpsertForm } from '../../components'
import { canWriteCinemaManagement } from '../../constants/managementAccess'
import { readCurrentUserRole } from '../../constants/userRoleLabels'

function CinemaView() {
  const navigate = useNavigate()
  const { id } = useParams()
  const canEdit = canWriteCinemaManagement(readCurrentUserRole())

  return (
    <CinemaUpsertForm
      mode="view"
      cinemaId={id}
      canEdit={canEdit}
      onCancel={() => navigate('/management/cinemas')}
      onEdit={() => navigate(`/management/cinemas/${id}/edit`)}
    />
  )
}

export default CinemaView
