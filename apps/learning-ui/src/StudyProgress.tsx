import type { LearnerOverviewQuery } from './generated/portal';
import './study-progress.css';

export function StudyProgress({
  items,
  modules,
}: {
  items: LearnerOverviewQuery['studyProgress'];
  modules: LearnerOverviewQuery['studyModules'];
}) {
  // A catalogue failure should not hide a successful progress result.
  const titles = new Map(modules?.map(({ moduleId, title }) => [moduleId, title]));
  return (
    <section className="panel study-progress" aria-labelledby="study-progress-title">
      <h2 id="study-progress-title">Study progress</h2>
      <small>
        Module activity for this fictional learner. Your API course results are separate.
      </small>
      {!items ? (
        <p>Study progress unavailable. Check API activity for the failed step.</p>
      ) : items.length === 0 ? (
        <p>No study progress recorded yet.</p>
      ) : (
        <ul>
          {items.map((item, index) => {
            const title = titles.get(item.moduleId) ?? item.moduleId;
            return (
              <li key={item.moduleId + '-' + index}>
                <div>
                  <strong>{title}</strong>
                  <b>{item.percentComplete}%</b>
                </div>
                <progress value={item.percentComplete} max={100} aria-label={title} />
                <small>
                  {item.assessmentsSubmitted} of {item.assessmentsTotal} assessments submitted
                </small>
                <small>
                  {item.lastActivityAt ? (
                    <>
                      Last activity{' '}
                      <time dateTime={item.lastActivityAt}>{item.lastActivityAt.slice(0, 10)}</time>
                    </>
                  ) : (
                    'No activity yet'
                  )}
                </small>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
