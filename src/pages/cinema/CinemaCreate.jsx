import { useNavigate } from 'react-router-dom'
import { CinemaUpsertForm } from '../../components'

function CinemaCreate() {
  const navigate = useNavigate()

  return (
    <CinemaUpsertForm
      mode="create"
      onCancel={() => navigate('/management/cinemas')}
      onSubmitted={() => navigate('/management/cinemas')}
    />
  )
}

export default CinemaCreate
