import { useNavigate, useParams } from 'react-router-dom'
import { CinemaUpsertForm } from '../../components'

function CinemaEdit() {
  const navigate = useNavigate()
  const { id } = useParams()

  return (
    <CinemaUpsertForm
      mode="edit"
      cinemaId={id}
      onCancel={() => navigate('/management/cinemas')}
      onSubmitted={() => navigate('/management/cinemas')}
    />
  )
}

export default CinemaEdit
