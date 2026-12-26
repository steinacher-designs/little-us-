package at.littleus.app;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** liest den Schrittsensor alle 15 Minuten ab, auch wenn die App zu ist */
public final class StepJob extends JobService {
    @Override public boolean onStartJob(JobParameters p) { Steps.read(this, () -> jobFinished(p, false)); return true; }
    @Override public boolean onStopJob(JobParameters p) { return false; }
}
