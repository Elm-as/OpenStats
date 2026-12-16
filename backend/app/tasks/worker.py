"""
Tâches Celery.

Lancer un worker (sous Windows, ajouter --pool=solo) :
    celery -A app.tasks.worker.celery worker --loglevel=info
"""

from app.tasks import get_celery

celery = get_celery()

_app = None


def _application():
    """Une seule application Flask par processus worker."""
    global _app
    if _app is None:
        from app import create_app
        _app = create_app()
    return _app


if celery:
    @celery.task(bind=True, name="openstats.execute_job")
    def execute_job_task(self, job_id: str):
        """Exécute un job dans le contexte Flask + Celery."""
        with _application().app_context():
            from app.services.job_service import _run_sync
            _run_sync(job_id)

    @celery.task(name="openstats.requete_differee", acks_late=False)
    def executer_requete(job_id: str):
        """Rejoue une requête lourde du mode en ligne (voir app/tasks/differe.py)."""
        with _application().app_context():
            from app.extensions import db
            from app.tasks.differe import executer
            try:
                executer(job_id)
            finally:
                db.session.remove()
else:
    # Stubs si Celery n'est pas disponible
    def execute_job_task(job_id: str):
        pass

    class _Indisponible:
        @staticmethod
        def delay(job_id: str):
            raise RuntimeError("Celery indisponible")

    executer_requete = _Indisponible()
