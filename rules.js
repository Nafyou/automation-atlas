export function valid(v, tasks) {
  if (
    !v ||
    typeof v.receipt !== "string" ||
    !/^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.test(
      v.receipt,
    )
  )
    return false;
  const left = tasks.find((t) => t.id === v.a),
    right = tasks.find((t) => t.id === v.b);
  return (
    !!left &&
    !!right &&
    left.ballot === right.ballot &&
    v.a !== v.b &&
    [v.a, v.b, "neither"].includes(v.choice)
  );
}
